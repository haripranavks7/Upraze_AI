# Atomic matching setup

The match feature uses `api/match.js`, a Vercel serverless function. It verifies the signed-in Firebase user, runs the pairing transaction with Firebase Admin, then writes both matched records in one transaction. Browser Firestore access to `matchRequests` is denied.

## Vercel environment variables

In **Vercel → Project → Settings → Environment Variables**, add this variable for Production and Preview:

```text
FIREBASE_SERVICE_ACCOUNT_JSON
```

Its value must be the complete JSON of a Firebase Admin service-account key for project `uprazein-784b1`.

Never place this value in `firebase-config.js`, HTML, Git, or the browser. Rotate the key if it was ever pasted into a public location.

Add this second variable for Upraze Brain:

```text
GEMINI_API_KEY
```

Paste your Gemini Developer API key only in Vercel's Environment Variables screen. It is used by `api/brain.js` and is never shipped to visitors.

## Deploy

```bash
npm install
vercel deploy --prod
firebase deploy --only firestore:rules,firestore:indexes
```

The website and API must run from the same Vercel deployment so `/api/match` is available. Firebase Hosting can still host an older static copy, but it cannot run this Vercel API route.
