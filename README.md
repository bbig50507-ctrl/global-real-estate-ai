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

Copy `.env.example` to `.env.local` and add the project values from Firebase Console.
The demo remains usable without Firebase configuration.

## Production deployment

Add these GitHub Actions secrets before merging to `main`:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `FIREBASE_SERVICE_ACCOUNT`

The deployment workflow builds and publishes to Firebase Hosting automatically.
