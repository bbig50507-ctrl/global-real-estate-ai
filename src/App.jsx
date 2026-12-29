import { useEffect, useMemo, useState } from 'react'
import {
  getFirebaseAuth,
  getFirebaseFirestore,
  getFirebaseFunctions,
  isAppCheckConfigured,
  isFirebaseConfigured,
} from './firebase'
import './App.css'

const demoProperties = [
  {
    id: 1,
    title: 'Penthouse overlooking the Marina',
    location: 'Dubai Marina, UAE',
    price: '$2,850,000',
    beds: 4,
    baths: 5,
    area: '6,240 ft²',
    type: 'Penthouse',
    image: '/images/marina-penthouse.svg',
  },
  {
    id: 2,
    title: 'Modern villa with private pool',
    location: 'Palm Jumeirah, UAE',
    price: '$4,950,000',
    beds: 5,
    baths: 6,
    area: '8,500 ft²',
    type: 'Villa',
    image: '/images/palm-villa.svg',
  },
  {
    id: 3,
    title: 'Skyline apartment in the city',
    location: 'London, United Kingdom',
    price: '$1,720,000',
    beds: 3,
    baths: 3,
    area: '1,980 ft²',
    type: 'Apartment',
    image: '/images/city-apartment.svg',
  },
]

function Icon({ name, size = 20 }) {
  const paths = {
    search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
    heart: <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78Z"/>,
    bed: <><path d="M3 5v14M3 10h18v9M7 10V7h5a3 3 0 0 1 3 3"/><path d="M3 16h18"/></>,
    bath: <><path d="M3 10h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5v-2Z"/><path d="M7 10V6a3 3 0 0 1 6 0"/></>,
    area: <><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M3 9h18"/></>,
    pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
    sparkles: <><path d="m12 3-1.5 4.5L6 9l4.5 1.5L12 15l1.5-4.5L18 9l-4.5-1.5L12 3Z"/></>,
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

function App() {
  const [query, setQuery] = useState('')
  const [type, setType] = useState('All')
  const [favorites, setFavorites] = useState([])
  const [chatOpen, setChatOpen] = useState(false)
  const [selectedProperty, setSelectedProperty] = useState(null)
  const [tourSent, setTourSent] = useState(false)
  const [firebaseUser, setFirebaseUser] = useState(null)
  const [firebaseAuth, setFirebaseAuth] = useState(null)
  const [liveProperties, setLiveProperties] = useState([])
  const [listingOpen, setListingOpen] = useState(false)
  const [listingTitle, setListingTitle] = useState('')
  const [listingLocation, setListingLocation] = useState('')
  const [askingPrice, setAskingPrice] = useState('')
  const [currency, setCurrency] = useState('gbp')
  const [checkoutBusy, setCheckoutBusy] = useState(false)
  const [notice, setNotice] = useState(() => {
    const paymentStatus = new URLSearchParams(window.location.search).get('payment')
    if (paymentStatus === 'success') return 'Payment received. Your listing will appear after Stripe confirms the payment.'
    if (paymentStatus === 'cancelled') return 'Checkout was cancelled. Your listing was not published.'
    return ''
  })
  const [messages, setMessages] = useState([
    { role: 'assistant', text: 'Tell me what you are looking for: location, budget, and lifestyle.' },
  ])
  const [chatInput, setChatInput] = useState('')

  useEffect(() => {
    let disposed = false
    let unsubscribe
    getFirebaseAuth()
      .then((client) => {
        if (!client || disposed) return
        setFirebaseAuth(client)
        unsubscribe = client.onAuthStateChanged(client.auth, setFirebaseUser)
      })
      .catch((error) => {
        console.error('Could not initialize Firebase Authentication', error)
        setNotice('Sign-in is temporarily unavailable.')
      })
    return () => {
      disposed = true
      unsubscribe?.()
    }
  }, [])

  useEffect(() => {
    let disposed = false
    let unsubscribe
    const loadListings = () => {
      getFirebaseFirestore()
        .then((client) => {
          if (!client || disposed) return
          const listings = client.query(
            client.collection(client.db, 'properties'),
            client.where('status', '==', 'published'),
          )
          unsubscribe = client.onSnapshot(
            listings,
            (snapshot) => setLiveProperties(snapshot.docs.map((document) => {
              const data = document.data()
              const featuredUntil = data.featuredUntil?.toDate?.()
              const currentlyFeatured = data.isFeatured && featuredUntil > new Date()
              return {
                id: document.id,
                image: '/images/marina-penthouse.svg',
                beds: '—',
                baths: '—',
                area: 'Contact agent',
                ...data,
                type: currentlyFeatured ? 'Featured' : 'Property',
                price: `${data.price} ${data.currency?.toUpperCase() ?? ''}`.trim(),
              }
            })),
            (error) => {
              console.error('Could not load published property listings', error)
              setNotice('Property listings could not be loaded. Please refresh and try again.')
            },
          )
        })
        .catch((error) => {
          console.error('Could not initialize property listings', error)
          setNotice('Property listings could not be loaded. Please refresh and try again.')
        })
    }
    let idleHandle
    let timeoutHandle
    if ('requestIdleCallback' in window) {
      idleHandle = window.requestIdleCallback(loadListings, { timeout: 2500 })
    } else {
      timeoutHandle = window.setTimeout(loadListings, 1200)
    }
    return () => {
      disposed = true
      if (idleHandle !== undefined) window.cancelIdleCallback(idleHandle)
      if (timeoutHandle !== undefined) window.clearTimeout(timeoutHandle)
      unsubscribe?.()
    }
  }, [])

  const visibleProperties = isFirebaseConfigured ? liveProperties : demoProperties
  const filtered = useMemo(() => visibleProperties.filter((property) => {
    const matchesType = type === 'All' || property.type === type
    return matchesType && `${property.title} ${property.location}`.toLowerCase().includes(query.toLowerCase())
  }), [visibleProperties, query, type])

  const handleSignIn = async () => {
    try {
      const client = await getFirebaseAuth()
      if (!client) {
        setNotice('Connect Firebase Auth and configure its Google sign-in provider to continue.')
        return
      }
      await client.signInWithPopup(client.auth, new client.GoogleAuthProvider())
      setNotice('')
    } catch (error) {
      console.error('Google sign-in failed', error)
      setNotice('Sign-in failed. Check that Google sign-in is enabled in Firebase Authentication.')
    }
  }

  const handleSignOut = async () => {
    try {
      await firebaseAuth.signOut(firebaseAuth.auth)
      setNotice('')
    } catch (error) {
      console.error('Sign-out failed', error)
      setNotice('Sign-out failed. Please try again.')
    }
  }

  const startFeaturedListingCheckout = async (event) => {
    event.preventDefault()
    if (!firebaseUser) {
      setNotice('Sign in before listing a property.')
      return
    }
    if (!isAppCheckConfigured) {
      setNotice('Firebase and App Check must be configured before payments can be enabled.')
      return
    }

    setCheckoutBusy(true)
    setNotice('')
    try {
      const client = await getFirebaseFunctions()
      if (!client) throw new Error('Firebase Functions is not configured.')
      const createCheckout = client.httpsCallable(client.functions, 'createFeaturedListingCheckout')
      const result = await createCheckout({
        title: listingTitle,
        location: listingLocation,
        askingPrice,
        currency,
      })
      const checkoutUrl = new URL(result.data.checkoutUrl)
      if (checkoutUrl.origin !== 'https://checkout.stripe.com') {
        throw new Error('Unexpected checkout destination.')
      }
      window.location.assign(checkoutUrl.href)
    } catch (error) {
      console.error('Could not start featured listing checkout', error)
      setNotice(error.code === 'functions/failed-precondition'
        ? 'Payments are not configured yet. Ask the administrator to finish the Firebase and Stripe setup.'
        : 'Secure checkout could not be started. Please try again.')
      setCheckoutBusy(false)
    }
  }

  const sendMessage = (event) => {
    event.preventDefault()
    const text = chatInput.trim()
    if (!text) return
    setMessages((current) => [
      ...current,
      { role: 'user', text },
      { role: 'assistant', text: 'I found strong matches for this brief. Refine them by budget, travel time, or preferred amenities.' },
    ])
    setChatInput('')
  }

  return (
    <main>
      <nav className="nav">
        <button className="brand" aria-label="Estate AI home">ESTATE<span>AI</span></button>
        <div className="nav-links">
          <button className="active">Discover</button>
          <button>Buy</button>
          <button>Rent</button>
          <button>Sell</button>
        </div>
        <div className="nav-actions">
          <button className="favorites" aria-label="Favorites">
            <Icon name="heart" />
            {favorites.length > 0 && <b>{favorites.length}</b>}
          </button>
          <button className="sign-in" onClick={() => firebaseUser ? handleSignOut() : handleSignIn()}>
            {firebaseUser ? 'Sign out' : 'Sign in'}
          </button>
          <button className="list-property" onClick={() => setListingOpen(true)}>List property</button>
        </div>
      </nav>

      <header className="hero">
        <div className="hero-content">
          <p className="eyebrow">CURATED HOMES. WORLDWIDE.</p>
          <h1>Find where you<br />belong</h1>
          <div className="search-panel">
            <div className="search-input">
              <Icon name="search" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="City, neighborhood, or landmark" aria-label="Search location" />
            </div>
            <button className="search-button" onClick={() => document.querySelector('.properties')?.scrollIntoView({ behavior: 'smooth' })}>Search</button>
          </div>
        </div>
      </header>

      <section className="properties">
        {notice && <p className="notice" role="status">{notice}</p>}
        <div className="section-heading">
          <div>
            <p className="eyebrow dark">HANDPICKED FOR YOU</p>
            <h2>Exceptional homes</h2>
          </div>
          <div className="filters">
            {['All', 'Apartment', 'Villa', 'Penthouse'].map((item) => (
              <button key={item} className={type === item ? 'selected' : ''} onClick={() => setType(item)}>{item}</button>
            ))}
          </div>
        </div>

        {filtered.length > 0 ? (
          <div className="property-grid">
            {filtered.map((property) => (
              <article className="property-card" key={property.id} onClick={() => { setSelectedProperty(property); setTourSent(false) }}>
                <div className="card-image">
                  <img src={property.image} alt={property.title} />
                  <button
                    className={`heart ${favorites.includes(property.id) ? 'saved' : ''}`}
                    onClick={(event) => {
                      event.stopPropagation()
                      setFavorites((current) => current.includes(property.id) ? current.filter((id) => id !== property.id) : [...current, property.id])
                    }}
                    aria-label="Toggle favorite"
                  >
                    <Icon name="heart" size={18} />
                  </button>
                  <span className="property-type">{property.type}</span>
                </div>
                <div className="card-content">
                  <p className="location"><Icon name="pin" size={15} /> {property.location}</p>
                  <h3>{property.title}</h3>
                  <div className="card-bottom">
                    <strong>{property.price}</strong>
                    <div className="stats">
                      <span><Icon name="bed" size={16} /> {property.beds}</span>
                      <span><Icon name="bath" size={16} /> {property.baths}</span>
                      <span><Icon name="area" size={16} /> {property.area}</span>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : <div className="empty">No properties match your search.</div>}
      </section>

      <button className="ai-launcher" onClick={() => setChatOpen(true)}>
        <Icon name="sparkles" /> Ask Estate AI
      </button>

      {chatOpen && (
        <aside className="chat">
          <header>
            <div><span className="status-dot" /><strong>Estate AI</strong></div>
            <button onClick={() => setChatOpen(false)} aria-label="Close assistant">×</button>
          </header>
          <div className="messages">
            {messages.map((message, index) => <p key={index} className={message.role}>{message.text}</p>)}
          </div>
          <form onSubmit={sendMessage}>
            <input value={chatInput} onChange={(event) => setChatInput(event.target.value)} placeholder="Describe your ideal home..." aria-label="Message Estate AI" />
            <button type="submit">Send</button>
          </form>
        </aside>
      )}

      {selectedProperty && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelectedProperty(null)
        }}>
          <section className="property-modal" role="dialog" aria-modal="true" aria-label={selectedProperty.title}>
            <button className="modal-close" onClick={() => setSelectedProperty(null)} aria-label="Close property details">×</button>
            <img src={selectedProperty.image} alt={selectedProperty.title} />
            <div className="modal-content">
              <p className="location"><Icon name="pin" size={15} /> {selectedProperty.location}</p>
              <h2>{selectedProperty.title}</h2>
              <div className="modal-meta">
                <strong>{selectedProperty.price}</strong>
                <span>{selectedProperty.beds} beds</span>
                <span>{selectedProperty.baths} baths</span>
                <span>{selectedProperty.area}</span>
              </div>
              {tourSent ? (
                <div className="tour-confirmation">Viewing request received. An advisor will contact you shortly.</div>
              ) : (
                <button className="tour-button" onClick={() => setTourSent(true)}>Request a viewing</button>
              )}
            </div>
          </section>
        </div>
      )}

      {listingOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !checkoutBusy) setListingOpen(false)
        }}>
          <section className="listing-modal" role="dialog" aria-modal="true" aria-label="Create a featured property listing">
            <button className="modal-close" onClick={() => setListingOpen(false)} aria-label="Close listing form" disabled={checkoutBusy}>×</button>
            <div className="listing-form-heading">
              <p className="eyebrow dark">REACH MORE BUYERS</p>
              <h2>Feature your property</h2>
              <p>Pay £19 or €19 once. Your listing is featured for 30 days after payment confirmation.</p>
            </div>
            {firebaseUser ? (
              <form className="listing-form" onSubmit={startFeaturedListingCheckout}>
                <label>
                  Property title
                  <input required minLength="5" maxLength="100" value={listingTitle} onChange={(event) => setListingTitle(event.target.value)} placeholder="e.g. Bright apartment near the river" />
                </label>
                <label>
                  City and location
                  <input required minLength="3" maxLength="120" value={listingLocation} onChange={(event) => setListingLocation(event.target.value)} placeholder="e.g. Manchester, United Kingdom" />
                </label>
                <div className="price-inputs">
                  <label>
                    Asking price
                    <input required maxLength="40" value={askingPrice} onChange={(event) => setAskingPrice(event.target.value)} placeholder="e.g. 325,000" />
                  </label>
                  <label>
                    Currency
                    <select value={currency} onChange={(event) => setCurrency(event.target.value)}>
                      <option value="gbp">GBP (£)</option>
                      <option value="eur">EUR (€)</option>
                    </select>
                  </label>
                </div>
                <button className="tour-button" type="submit" disabled={checkoutBusy}>
                  {checkoutBusy ? 'Opening secure checkout…' : `Pay ${currency === 'gbp' ? '£19' : '€19'} and feature for 30 days`}
                </button>
                <small>Secure payment by Stripe. Card details are entered on Stripe, never on this site. Tax is calculated at checkout.</small>
              </form>
            ) : (
              <div className="sign-in-prompt">
                <p>{isFirebaseConfigured ? 'Sign in with Google to create and manage your property listing.' : 'Firebase must be configured before you can publish a listing.'}</p>
                <button className="tour-button" onClick={handleSignIn} disabled={!isFirebaseConfigured}>Sign in with Google</button>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  )
}

export default App
