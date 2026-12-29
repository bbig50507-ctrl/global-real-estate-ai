import { initializeApp } from 'firebase/app'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const isFirebaseConfigured = [
  firebaseConfig.apiKey,
  firebaseConfig.authDomain,
  firebaseConfig.projectId,
  firebaseConfig.appId,
].every(Boolean)

export const isAppCheckConfigured = Boolean(import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY)
export const firebaseApp = isFirebaseConfigured ? initializeApp(firebaseConfig) : null
let appCheckPromise

async function ensureAppCheck() {
  if (!firebaseApp || !isAppCheckConfigured) return
  appCheckPromise ??= import('firebase/app-check').then(({ initializeAppCheck, ReCaptchaV3Provider }) => (
    initializeAppCheck(firebaseApp, {
      provider: new ReCaptchaV3Provider(import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY),
      isTokenAutoRefreshEnabled: true,
    })
  ))
  await appCheckPromise
}

export async function getFirebaseAuth() {
  if (!firebaseApp) return null
  await ensureAppCheck()
  const sdk = await import('firebase/auth')
  return { ...sdk, auth: sdk.getAuth(firebaseApp) }
}

export async function getFirebaseFirestore() {
  if (!firebaseApp) return null
  await ensureAppCheck()
  const sdk = await import('firebase/firestore')
  return { ...sdk, db: sdk.getFirestore(firebaseApp) }
}

export async function getFirebaseFunctions() {
  if (!firebaseApp) return null
  await ensureAppCheck()
  const sdk = await import('firebase/functions')
  return { ...sdk, functions: sdk.getFunctions(firebaseApp, 'europe-west1') }
}
