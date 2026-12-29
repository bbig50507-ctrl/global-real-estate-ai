# Estate AI

An AI-powered global real estate marketplace MVP built with React, Vite, and Firebase-ready configuration.

## Features

- Property discovery search
- Property type filters
- Favorites
- Responsive property cards
- Interactive Estate AI chat prototype

## Development

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
npm run preview
```

## Firebase configuration

Copy `.env.example` to `.env.local` and add the web app values from Firebase Console.
Enable Google sign-in in Firebase Authentication, create a Firestore database, and register
the web app with Firebase App Check (reCAPTCHA v3). The demo remains usable without Firebase.

## Production deployment

The deployment workflow publishes Hosting, Cloud Functions, and Firestore/Storage rules.
It requires a Firebase project on the Blaze plan and a Google service account authorized
to deploy Firebase services. Add these GitHub Actions secrets:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_APPCHECK_SITE_KEY`
- `FIREBASE_SERVICE_ACCOUNT`
- `VITE_FIREBASE_PROJECT_ID`

Set the repository Actions variable `FIREBASE_DEPLOY_ENABLED` to `true` only when the
services and secrets below are configured. Until then, pushes run the build checks and skip
deployment.

Before deploying, create the Stripe webhook endpoint
`https://europe-west1-<PROJECT_ID>.cloudfunctions.net/stripeWebhook` for
`checkout.session.completed` and `checkout.session.async_payment_succeeded`. Configure
Stripe Tax and its UK/EU registrations, then store Stripe **test-mode** secrets in Firebase:

```bash
firebase functions:secrets:set STRIPE_SECRET_KEY
firebase functions:secrets:set STRIPE_WEBHOOK_SECRET
```

Use the `sk_test_...` key and webhook `whsec_...` secret at first. Never commit them or
paste them into chat. The checkout collects payment on Stripe, not bank login credentials;
the listing is published only after a signed Stripe webhook confirms payment. The £19/€19
featured placement expires after 30 days. Switch to live Stripe credentials only after
tax, terms/refunds, webhook delivery, and test payments have been reviewed.

When all required secrets and Firebase services are configured, pushes to `main` deploy
automatically. This repository does not currently have those credentials, so a live payment
or production deployment cannot be completed from this session.
