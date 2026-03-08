# Hall Pass — Setup & Deployment Guide

## What you'll need
- A free Google account
- About 30 minutes

---

## Step 1 — Create a Firebase project

1. Go to **console.firebase.google.com** and sign in with Google
2. Click **"Add project"**
3. Name it something like `hall-pass` → click Continue
4. Disable Google Analytics (you don't need it) → click **Create project**
5. Once it loads, click **Continue**

---

## Step 2 — Set up the database (Firestore)

1. In the left sidebar, click **Build → Firestore Database**
2. Click **"Create database"**
3. Choose **"Start in test mode"** → click Next
4. Pick any location (closest to you) → click **Enable**

> ⚠️ Test mode allows open read/write for 30 days. After deploying,
> come back and set up proper security rules (see bottom of this guide).

---

## Step 3 — Get your Firebase config keys

1. Click the **gear icon** (⚙️) next to "Project Overview" → **Project settings**
2. Scroll down to **"Your apps"** section
3. Click the **</>** (web) icon to add a web app
4. Name it `hall-pass-web` → click **Register app**
5. You'll see a code block containing `firebaseConfig`. Copy the values — you need:
   - `apiKey`
   - `authDomain`
   - `projectId`
   - `storageBucket`
   - `messagingSenderId`
   - `appId`

---

## Step 4 — Add your config to the app

Open `src/App.jsx` and find this section near the top:

```js
const firebaseConfig = {
  apiKey:            "YOUR_API_KEY",
  authDomain:        "YOUR_PROJECT_ID.firebaseapp.com",
  projectId:         "YOUR_PROJECT_ID",
  storageBucket:     "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId:             "YOUR_APP_ID",
};
```

Replace each `"YOUR_..."` value with the actual values from Step 3.

---

## Step 5 — Add your real teachers, classes & students

Still in `src/App.jsx`, find the `CLASSES` array and replace the sample
data with your school's real data. Follow the same format:

```js
{
  id: "cls1",           // must be unique for each class
  name: "AP Biology",   // class name
  room: "Room 204",     // room number
  teacher: "Ms. Rivera",
  students: [
    "First Last",
    "First Last",
    // ...
  ],
},
```

Also update the PINs near the top if you want to change them:
```js
const TEACHER_PIN = "1234";
const ADMIN_PIN   = "0000";
```

---

## Step 6 — Deploy to Vercel (free, takes 5 minutes)

1. Create a free account at **vercel.com** (sign in with Google)
2. Install the Vercel CLI, or use the web interface:
   - Go to **vercel.com/new**
   - Click **"Deploy without Git"** → drag and drop this entire project folder
3. Vercel will build and deploy automatically
4. You'll get a URL like `hall-pass-abc123.vercel.app`

**Or use GitHub (recommended for easy future updates):**
1. Create a free account at **github.com**
2. Create a new repository, upload this project folder
3. Go to vercel.com → New Project → Import from GitHub
4. Select your repo → Deploy
5. Any time you edit and push to GitHub, Vercel redeploys automatically

---

## Step 7 — Lock down Firestore (important before sharing the URL)

Once you're live, go back to Firebase Console:

1. **Build → Firestore Database → Rules**
2. Replace the default rules with:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /passes/{passId} {
      allow read, write: if true;  // open — fine for a school intranet
    }
  }
}
```

For a more locked-down setup (recommended if the URL is public):
- Consider adding Firebase Authentication so only school Google accounts can access it
- Ask a developer or post in the Firebase community for help with auth rules

---

## Ongoing maintenance

- **Add a new class/student:** Edit the `CLASSES` array in `src/App.jsx` and redeploy
- **Change PINs:** Edit `TEACHER_PIN` / `ADMIN_PIN` in `src/App.jsx` and redeploy
- **View raw data:** Firebase Console → Firestore Database → `passes` collection
- **Delete old passes:** You can delete documents directly in the Firebase Console

---

## Troubleshooting

| Problem | Fix |
|---|---|
| "Connecting to database…" forever | Check your `firebaseConfig` values are correct |
| Changes not saving | Make sure Firestore is in test mode or rules allow writes |
| App looks broken after deploy | Check the Vercel build log for errors |
| Students not showing up | Make sure their names are in the `CLASSES` array exactly as spelled |
