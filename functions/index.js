const { createHmac, timingSafeEqual } = require('node:crypto')
const { initializeApp } = require('firebase-admin/app')
const { FieldValue, Timestamp, getFirestore } = require('firebase-admin/firestore')
const { defineSecret } = require('firebase-functions/params')
const { HttpsError, onCall, onRequest } = require('firebase-functions/v2/https')

const app = initializeApp()

const db = getFirestore()
const stripeSecretKey = defineSecret('STRIPE_SECRET_KEY')
const stripeWebhookSecret = defineSecret('STRIPE_WEBHOOK_SECRET')
const FEATURED_PRICE_MINOR = 1900
const FEATURED_DAYS = 30
const ALLOWED_CURRENCIES = new Set(['gbp', 'eur'])

exports.createFeaturedListingCheckout = onCall(
  { region: 'europe-west1', secrets: [stripeSecretKey], enforceAppCheck: true },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Sign in before listing a property.')
    }

    const { title, location, askingPrice, currency } = request.data ?? {}
    if (
      typeof title !== 'string' || title.trim().length < 5 || title.trim().length > 100
      || typeof location !== 'string' || location.trim().length < 3 || location.trim().length > 120
      || typeof askingPrice !== 'string' || askingPrice.trim().length > 40
      || !ALLOWED_CURRENCIES.has(currency)
    ) {
      throw new HttpsError('invalid-argument', 'Enter a valid title, location, asking price, and currency.')
    }

    const projectId = app.options.projectId
    if (!projectId) {
      throw new HttpsError('failed-precondition', 'The Firebase project has not been configured.')
    }
    const appBaseUrl = `https://${projectId}.web.app`

    const listingRef = db.collection('properties').doc()
    const orderRef = db.collection('checkoutOrders').doc()
    const listing = {
      title: title.trim(),
      location: location.trim(),
      price: askingPrice.trim(),
      currency,
      ownerId: request.auth.uid,
      status: 'pending_payment',
      isFeatured: false,
      createdAt: FieldValue.serverTimestamp(),
    }

    await listingRef.create(listing)
    await orderRef.create({
      userId: request.auth.uid,
      listingId: listingRef.id,
      amount: FEATURED_PRICE_MINOR,
      currency,
      status: 'pending',
      createdAt: FieldValue.serverTimestamp(),
    })

    const checkout = new URLSearchParams({
      mode: 'payment',
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][currency]': currency,
      'line_items[0][price_data][unit_amount]': String(FEATURED_PRICE_MINOR),
      'line_items[0][price_data][product_data][name]': 'Featured property listing — 30 days',
      'automatic_tax[enabled]': 'true',
      billing_address_collection: 'required',
      'tax_id_collection[enabled]': 'true',
      success_url: `${appBaseUrl}/?payment=success`,
      cancel_url: `${appBaseUrl}/?payment=cancelled`,
      client_reference_id: request.auth.uid,
      'metadata[orderId]': orderRef.id,
      'metadata[listingId]': listingRef.id,
      'metadata[userId]': request.auth.uid,
    })

    const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${stripeSecretKey.value()}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: checkout,
      signal: AbortSignal.timeout(15000),
    })

    const session = await response.json()
    if (!response.ok || typeof session.url !== 'string') {
      console.error('Stripe Checkout session creation failed', session.error?.type ?? response.status)
      throw new HttpsError('internal', 'Could not start secure checkout. Please try again.')
    }

    await orderRef.update({ stripeSessionId: session.id })
    return { checkoutUrl: session.url }
  },
)

function hasValidStripeSignature(rawBody, signatureHeader, secret) {
  if (typeof signatureHeader !== 'string') return false
  const parts = signatureHeader.split(',').map((part) => part.split('=', 2))
  const timestamp = parts.find(([key]) => key === 't')?.[1]
  const signatures = parts.filter(([key]) => key === 'v1').map(([, value]) => value)
  if (!timestamp || !/^\d+$/.test(timestamp) || signatures.length === 0) return false
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false

  const expected = createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest()
  return signatures.some((signature) => {
    if (!/^[a-f0-9]{64}$/i.test(signature)) return false
    return timingSafeEqual(expected, Buffer.from(signature, 'hex'))
  })
}

exports.stripeWebhook = onRequest(
  { region: 'europe-west1', secrets: [stripeWebhookSecret] },
  async (request, response) => {
    if (request.method !== 'POST') {
      response.status(405).send('Method not allowed')
      return
    }

    const rawBody = request.rawBody?.toString('utf8')
    if (!rawBody || !hasValidStripeSignature(rawBody, request.get('stripe-signature'), stripeWebhookSecret.value())) {
      response.status(400).send('Invalid Stripe signature')
      return
    }

    let event
    try {
      event = JSON.parse(rawBody)
    } catch (error) {
      console.error('Stripe sent an invalid JSON webhook payload', error)
      response.status(400).send('Invalid payload')
      return
    }

    const session = event.data?.object
    if (
      !['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)
      || session?.payment_status !== 'paid'
    ) {
      response.status(200).send('Ignored')
      return
    }

    const { orderId, listingId, userId } = session.metadata ?? {}
    if (!event.id || !orderId || !listingId || !userId) {
      response.status(400).send('Missing checkout metadata')
      return
    }

    const eventRef = db.collection('processedStripeEvents').doc(event.id)
    const orderRef = db.collection('checkoutOrders').doc(orderId)
    const listingRef = db.collection('properties').doc(listingId)

    try {
      await db.runTransaction(async (transaction) => {
        const eventSnapshot = await transaction.get(eventRef)
        if (eventSnapshot.exists) return

        const [orderSnapshot, listingSnapshot] = await Promise.all([
          transaction.get(orderRef),
          transaction.get(listingRef),
        ])
        if (
          !orderSnapshot.exists
          || !listingSnapshot.exists
          || orderSnapshot.data().userId !== userId
          || orderSnapshot.data().listingId !== listingId
          || orderSnapshot.data().stripeSessionId !== session.id
          || session.client_reference_id !== userId
          || session.amount_subtotal !== orderSnapshot.data().amount
          || session.currency !== orderSnapshot.data().currency
          || listingSnapshot.data().ownerId !== userId
        ) {
          throw new Error('Checkout metadata does not match the stored order.')
        }

        const featuredUntil = Timestamp.fromMillis(Date.now() + FEATURED_DAYS * 24 * 60 * 60 * 1000)
        transaction.create(eventRef, { processedAt: FieldValue.serverTimestamp() })
        transaction.update(orderRef, {
          status: 'paid',
          stripePaymentIntentId: session.payment_intent ?? null,
          paidAt: FieldValue.serverTimestamp(),
        })
        transaction.update(listingRef, {
          status: 'published',
          isFeatured: true,
          featuredUntil,
        })
      })
    } catch (error) {
      console.error('Failed to apply paid featured listing', error)
      response.status(500).send('Could not apply payment')
      return
    }

    response.status(200).send('OK')
  },
)
