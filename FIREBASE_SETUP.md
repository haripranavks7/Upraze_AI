# Upraze.in — no-cost Firebase setup

This version is designed for the Firebase **Spark** plan: no Cloud Functions, no billing account, and no Gemini API key in your project.

## 1. Firebase Authentication

Firebase Console → **Authentication** → **Sign-in method**:

- Enable **Google**.
- Enable **Google** only. The app uses Google sign-in for eligibility, while posts, votes and contributions remain anonymous in the visible interface.
- Add your deployed `upraze.in` domain under **Settings → Authorised domains**.

## 2. Firestore (no Firebase Storage)

- Firebase Console → **Firestore Database** → create a database in production mode.
- Do **not** activate Firebase Storage. Firebase now requires the Blaze plan to create a new default Storage bucket, so it does not meet this project’s strict no-billing requirement.
- Marketplace listings collect item details and a contact handle only; image uploads are deliberately unavailable in this no-cost build.
- Deploy the included Firestore rules when you deploy Hosting. They require Google-authenticated users to create content and keep account details out of the visible interface.

## 3. Enable Firebase AI Logic — no key to paste

Firebase Console → **Build → Firebase AI Logic** → **Get started**:

1. Choose **Gemini Developer API**.
2. Choose the **free tier / Spark plan**.
3. Complete the App Check setup requested by Firebase AI Logic.

Do **not** paste a Gemini API key anywhere. Modern Firebase AI Logic uses Firebase’s managed authorization for the Gemini Developer API. The website calls it from `firebase-client.js` through Firebase’s SDK and App Check.

## 4. Deploy

Install the CLI and deploy only the free services:

```bash
npm install -g firebase-tools
firebase login
firebase use uprazein-784b1
firebase deploy --only hosting,firestore:rules
```

## What works for free

- Firebase Hosting, Google login, and Firestore within Spark quotas.
- Community Brain notes and questions.
- Firebase AI Logic with Gemini Developer API free-tier limits.
- Confessions, replies, likes, polls, match requests, outings, gaming posts and marketplace data.

## Marketplace images

Firebase Storage cannot be provisioned on the Spark plan. Do not run `firebase deploy --only storage` and do not click **Get started** for Storage if you want to remain fully no-cost.

If you later decide to add a billing account, you can enable Blaze and Firebase Storage. Until then, keep marketplace listings text-only; never store image files or base64 image data in Firestore.

## Important Spark-plan limits

- Free Gemini requests are rate-limited; the site will show an error when the quota is exhausted.
- Firestore can hide confessions after 48 hours, but no-cost Firebase cannot run a guaranteed background deletion schedule. Old records remain inaccessible by the site and can be manually cleaned in the Firebase Console.
- A 48-hour match is finalized when the user returns to the site; guaranteed scheduled matching needs Cloud Functions/Blaze.
- Browser-only safety checks are helpful but cannot stop a determined attacker. App Check and strict Firestore rules are essential. Do not launch an unmoderated anonymous platform without an escalation/report process.

Firebase’s official setup recommends the modular SDK and App Check for Firebase AI Logic. [Firebase AI Logic](https://firebase.google.com/docs/ai-logic/get-started?platform=web) · [Anonymous Auth](https://firebase.google.com/docs/auth/web/anonymous-auth) · [Security Rules](https://firebase.google.com/docs/rules)
