import { initializeApp, getApps, getApp } from 'firebase/app'
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
} from 'firebase/auth'
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  query,
  orderBy,
  limit,
  where,
  type Firestore,
} from 'firebase/firestore'
import type { Issue, Report, Role, Session, User } from './types'

// Firebase project configuration
// Users can provide these via Vite environment variables (.env) or directly here
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
}

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.projectId &&
  !firebaseConfig.apiKey.includes('YOUR_')
)

let app: ReturnType<typeof initializeApp> | null = null
let auth: Auth | null = null
let db: Firestore | null = null

if (isFirebaseConfigured) {
  try {
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)
    auth = getAuth(app)
    db = getFirestore(app)
  } catch (err) {
    console.warn('Firebase initialization notice:', err)
  }
}

/**
 * Register a new user using Firebase Authentication and save profile in Firestore.
 */
export async function registerWithFirebase(
  email: string,
  password: string,
  fullName: string,
  role: Role = 'citizen'
): Promise<Session> {
  if (!isFirebaseConfigured || !auth || !db) {
    throw new Error('Firebase is not yet configured with project API keys.')
  }

  const credential = await createUserWithEmailAndPassword(auth, email, password)
  const uid = credential.user.uid
  const token = await credential.user.getIdToken()

  const userProfile: User = {
    id: uid,
    email: email.toLowerCase(),
    full_name: fullName.trim() || 'Civic User',
    role,
    must_change_password: false,
  }

  // Save user profile in Firestore
  await setDoc(doc(db, 'users', uid), {
    ...userProfile,
    created_at: new Date().toISOString(),
  })

  return { token, user: userProfile }
}

/**
 * Sign in an existing user using Firebase Authentication and fetch profile from Firestore.
 */
export async function loginWithFirebase(
  email: string,
  password: string,
  expectedRole?: Role
): Promise<Session> {
  if (!isFirebaseConfigured || !auth || !db) {
    throw new Error('Firebase is not yet configured with project API keys.')
  }

  const credential = await signInWithEmailAndPassword(auth, email, password)
  const uid = credential.user.uid
  const token = await credential.user.getIdToken()

  // Fetch user profile from Firestore
  const userDocRef = doc(db, 'users', uid)
  const userSnapshot = await getDoc(userDocRef)

  let userProfile: User

  if (userSnapshot.exists()) {
    const data = userSnapshot.data()
    userProfile = {
      id: uid,
      email: data.email || email,
      full_name: data.full_name || 'LATTICE User',
      role: (data.role as Role) || 'citizen',
      must_change_password: Boolean(data.must_change_password),
    }
  } else {
    // If user exists in Auth but not Firestore, create document
    const namePart = email.split('@')[0].replace(/[._-]/g, ' ')
    userProfile = {
      id: uid,
      email: email.toLowerCase(),
      full_name: namePart.replace(/\b\w/g, (c) => c.toUpperCase()),
      role: expectedRole || 'citizen',
      must_change_password: false,
    }
    await setDoc(userDocRef, {
      ...userProfile,
      created_at: new Date().toISOString(),
    })
  }

  if (expectedRole && userProfile.role !== expectedRole) {
    throw new Error(`This account is registered as ${userProfile.role}, not ${expectedRole}.`)
  }

  return { token, user: userProfile }
}

/**
 * Sign out of Firebase.
 */
export async function logoutFromFirebase(): Promise<void> {
  if (auth) {
    await signOut(auth)
  }
}

/**
 * Fetch all public road hazard issues from Firestore.
 */
export async function fetchIssuesFromFirestore(): Promise<Issue[]> {
  if (!isFirebaseConfigured || !db) {
    return []
  }

  const issuesQuery = query(collection(db, 'issues'), orderBy('created_at', 'desc'), limit(100))
  const snapshot = await getDocs(issuesQuery)

  return snapshot.docs.map((docSnap) => ({
    id: docSnap.id,
    ...(docSnap.data() as Omit<Issue, 'id'>),
  }))
}

/**
 * Create a new hazard report in Firestore.
 */
export async function createReportInFirestore(
  reportData: Omit<Report, 'id' | 'created_at'>
): Promise<Report> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firestore is not configured.')
  }

  const docData = {
    ...reportData,
    created_at: new Date().toISOString(),
    status: 'pending_review',
  }

  const docRef = await addDoc(collection(db, 'reports'), docData)

  // Also create or link to an issue
  const issueDoc = {
    category: reportData.category,
    description: reportData.description,
    latitude: reportData.latitude,
    longitude: reportData.longitude,
    severity: reportData.severity,
    status: 'open',
    report_count: 1,
    volunteer_assigned: false,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }

  const issueRef = await addDoc(collection(db, 'issues'), issueDoc)
  await updateDoc(docRef, { issue_id: issueRef.id })

  return {
    id: docRef.id,
    ...docData,
    issue_id: issueRef.id,
  } as Report
}

/**
 * Fetch reports submitted by a specific user from Firestore.
 */
export async function fetchMyReportsFromFirestore(userEmail: string): Promise<Report[]> {
  if (!isFirebaseConfigured || !db) {
    return []
  }

  const reportsQuery = query(
    collection(db, 'reports'),
    where('user_email', '==', userEmail.toLowerCase()),
    limit(50)
  )
  const snapshot = await getDocs(reportsQuery)

  return snapshot.docs.map((docSnap) => ({
    id: docSnap.id,
    ...(docSnap.data() as Omit<Report, 'id'>),
  }))
}

export { auth, db }
