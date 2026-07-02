# SplitKaro 💸

A shared expense tracking and settlement app for friends and roommates. Create groups, log shared expenses, split costs, and settle dues with photo proof — all in one place.

Built with **React Native (Expo)** + **Node.js/Express** + **MongoDB** + **Firebase**.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Project Structure](#project-structure)
- [Files You Must Create](#files-you-must-create)
- [Setup — Step by Step](#setup--step-by-step)
  - [1. Clone the repo](#1-clone-the-repo)
  - [2. Firebase setup](#2-firebase-setup)
  - [3. MongoDB setup](#3-mongodb-setup)
  - [4. Cloudinary setup](#4-cloudinary-setup)
  - [5. Frontend environment](#5-frontend-environment)
  - [6. Backend environment](#6-backend-environment)
  - [7. Install dependencies](#7-install-dependencies)
  - [8. Run the app](#8-run-the-app)
- [Environment Variables Reference](#environment-variables-reference)
- [Common Issues](#common-issues)

---

## Features

- 📱 Phone number login via OTP (Firebase Authentication)
- 👥 Create or join groups with a 6-character invite code
- 🧾 Submit shared expenses with photo proof
- ⚖️ Net balance calculation (computed on-the-fly, never stored)
- 💳 Two-sided payment confirmation with proof upload
- 🔔 Push notifications via Firebase Cloud Messaging (FCM)
- 🖼️ Image storage via Cloudinary
- 🌐 Works on Android, iOS, and Web (browser)

---

## Tech Stack

| Layer | Technology |
|---|---|
| Mobile Frontend | React Native + Expo |
| Navigation | React Navigation (Stack + Bottom Tabs) |
| State Management | Zustand |
| Backend | Node.js + Express |
| Database | MongoDB (Mongoose) |
| Authentication | Firebase Authentication (Phone OTP) |
| Push Notifications | Firebase Cloud Messaging (FCM) |
| Image Storage | Cloudinary |

---

## Prerequisites

Make sure you have these installed before starting:

| Tool | Version | Install |
|---|---|---|
| Node.js | 18+ | [nodejs.org](https://nodejs.org) |
| npm | 9+ | Included with Node.js |
| Git | any | [git-scm.com](https://git-scm.com) |
| Expo CLI | latest | `npm install -g expo-cli` |

**Accounts you need to create:**
- [Firebase](https://firebase.google.com) — for Auth + FCM
- [MongoDB Atlas](https://cloud.mongodb.com) — for the database (free tier works)
- [Cloudinary](https://cloudinary.com) — for image uploads (free tier works)

---

## Project Structure

```
SplitKaro/
├── .env                          ← Frontend env vars (you create this)
├── .env.example                  ← Frontend env template
├── App.js                        ← Root app entry point
├── app.json                      ← Expo config
├── package.json                  ← Frontend dependencies
│
├── src/
│   ├── navigation/               ← Stack + Tab navigators
│   ├── screens/
│   │   ├── auth/                 ← Phone login, OTP, profile setup
│   │   ├── home/                 ← Dashboard, create/join group
│   │   ├── group/                ← Group detail, expenses, settings
│   │   ├── activity/             ← Notifications feed
│   │   └── profile/              ← My profile, edit profile
│   ├── components/               ← Reusable UI (bottom sheets, cards)
│   ├── services/                 ← All API calls (axios)
│   ├── store/                    ← Zustand global state
│   ├── utils/                    ← Balance calculator, image picker, etc.
│   └── constants/                ← Colors, typography, config
│
└── server/
    ├── .env                      ← Backend env vars (you create this)
    ├── .env.example              ← Backend env template
    ├── firebase-service-account.json  ← Firebase Admin key (you create this)
    ├── server.js                 ← Express + Socket.IO entry point
    ├── routes/                   ← API route definitions
    ├── controllers/              ← Business logic
    ├── models/                   ← Mongoose schemas
    ├── middleware/               ← Auth, upload middleware
    └── utils/                    ← Balance calculator, notifications, etc.
```

---

## Files You Must Create

These files are **not included in the repo** (they contain secrets). You must create them yourself before running the app.

### 1. `server/firebase-service-account.json`

This is the Firebase Admin SDK private key. Required for verifying OTPs and sending push notifications.

**Steps:**
1. Go to [Firebase Console](https://console.firebase.google.com)
2. Select your project → **Project Settings** (gear icon)
3. Click the **Service Accounts** tab
4. Click **"Generate new private key"** → confirm → download the JSON file
5. Rename it to `firebase-service-account.json` and place it inside `server/`

> ⚠️ This file contains your private key. It is in `.gitignore`. Never commit it.

---

### 2. `GoogleService-Info.plist` (iOS only)

Required if building for iOS.

**Steps:**
1. Firebase Console → Your project → **Project Settings** → **Your apps**
2. Click the **iOS** app (or add one if not created)
3. Download `GoogleService-Info.plist`
4. Place it in the **root** of the project (next to `app.json`)

---

### 3. `google-services.json` (Android only)

Required if building for Android.

**Steps:**
1. Firebase Console → Your project → **Project Settings** → **Your apps**
2. Click the **Android** app (or add one if not created)
3. Download `google-services.json`
4. Place it in the **root** of the project (next to `app.json`)

---

### 4. `.env` (Frontend)

Copy the template and fill in your values:

```bash
cp .env.example .env
```

Then edit `.env` — see [Frontend Environment Variables](#5-frontend-environment) below.

---

### 5. `server/.env` (Backend)

Copy the template and fill in your values:

```bash
cp server/.env.example server/.env
```

Then edit `server/.env` — see [Backend Environment Variables](#6-backend-environment) below.

---

## Setup — Step by Step

### 1. Clone the repo

```bash
git clone https://github.com/YOUR_USERNAME/splitkaro.git
cd splitkaro
```

---

### 2. Firebase setup

1. Go to [Firebase Console](https://console.firebase.google.com) → create a new project (or use existing)
2. Enable **Phone Authentication**:
   - Authentication → Sign-in method → Phone → Enable
3. Add a **Web app** to your project:
   - Project Settings → Your apps → Add app → Web
   - Copy the `firebaseConfig` values (you'll need them for `.env`)
4. Enable **Cloud Messaging (FCM)**:
   - Project Settings → Cloud Messaging → note your **Server key**
5. Download the **Admin SDK service account key** (see [Files You Must Create](#files-you-must-create) above)

---

### 3. MongoDB setup

**Option A — MongoDB Atlas (Cloud, recommended)**

1. Sign up at [cloud.mongodb.com](https://cloud.mongodb.com)
2. Create a free **M0** cluster
3. Under **Database Access** → create a DB user with a password
4. Under **Network Access** → Add IP → **Allow from anywhere** (`0.0.0.0/0`)
5. Click **Connect** on your cluster → **Drivers** → copy the connection string
6. Replace `<username>` and `<password>` in the connection string with your DB user credentials
7. Paste the URI into `server/.env` as `MONGODB_URI`

**Option B — Local MongoDB**

```bash
# macOS (Homebrew)
brew tap mongodb/brew
brew install mongodb-community
brew services start mongodb-community
```

Use `MONGODB_URI=mongodb://localhost:27017/splitkaro` in `server/.env`.

---

### 4. Cloudinary setup

1. Sign up at [cloudinary.com](https://cloudinary.com)
2. Go to your **Dashboard**
3. Copy **Cloud name**, **API Key**, and **API Secret**
4. Paste them into `server/.env`

---

### 5. Frontend environment

```bash
cp .env.example .env
```

Edit `.env`:

```env
EXPO_PUBLIC_API_URL=http://YOUR_LOCAL_IP:3000/api
EXPO_PUBLIC_FIREBASE_API_KEY=...
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=...
EXPO_PUBLIC_FIREBASE_PROJECT_ID=...
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=...
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
EXPO_PUBLIC_FIREBASE_APP_ID=...
```

> **How to find your local IP:** Start the backend server (`npm run dev` inside `server/`). It will print your local IP in the terminal automatically.

---

### 6. Backend environment

```bash
cp server/.env.example server/.env
```

Edit `server/.env`:

```env
PORT=3000
MONGODB_URI=mongodb+srv://user:pass@cluster0.xxxxx.mongodb.net/splitkaro
JWT_SECRET=a_long_random_string
DEV_MODE=true
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
FIREBASE_SERVICE_ACCOUNT_PATH=./firebase-service-account.json
```

---

### 7. Install dependencies

```bash
# Install frontend dependencies
npm install

# Install backend dependencies
cd server && npm install && cd ..
```

---

### 8. Run the app

You need **two terminals** running at the same time.

**Terminal 1 — Backend server:**
```bash
cd server
npm run dev
```

You should see:
```
MongoDB connected
🚀 SplitKaro server is running!
   Local:   http://localhost:3000
   Network: http://192.168.x.x:3000
```

Copy the **Network URL** and update `EXPO_PUBLIC_API_URL` in your root `.env`.

**Terminal 2 — Frontend (web):**
```bash
npm run web
```

Then open [http://localhost:8081](http://localhost:8081) in your browser.

**For iOS/Android (physical device):**
```bash
npm start
```
Scan the QR code with the **Expo Go** app on your phone (both phone and computer must be on the same Wi-Fi).

> ⚠️ For iOS/Android native builds with push notifications, you need to run `npx expo prebuild` and build natively. See [Expo Prebuild docs](https://docs.expo.dev/workflow/prebuild/).

---

## Environment Variables Reference

### Root `.env` (Frontend)

| Variable | Required | Description |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | ✅ | Backend API URL (e.g. `http://192.168.0.10:3000/api`) |
| `EXPO_PUBLIC_FIREBASE_API_KEY` | ✅ | Firebase web API key |
| `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` | ✅ | Firebase auth domain |
| `EXPO_PUBLIC_FIREBASE_PROJECT_ID` | ✅ | Firebase project ID |
| `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET` | ✅ | Firebase storage bucket |
| `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | ✅ | Firebase messaging sender ID |
| `EXPO_PUBLIC_FIREBASE_APP_ID` | ✅ | Firebase app ID |

### `server/.env` (Backend)

| Variable | Required | Description |
|---|---|---|
| `PORT` | ✅ | Port the server listens on (default: `3000`) |
| `MONGODB_URI` | ✅ | MongoDB connection string |
| `JWT_SECRET` | ✅ | Secret for signing JWT tokens (use a long random string) |
| `DEV_MODE` | optional | Set `true` to relax CORS in development |
| `CLOUDINARY_CLOUD_NAME` | ✅ | Your Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | ✅ | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | ✅ | Cloudinary API secret |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | ✅ | Path to Firebase Admin SDK JSON (e.g. `./firebase-service-account.json`) |

---

## Common Issues

### API timeout / `ECONNABORTED`
The app is hitting the wrong IP. Your local IP changes when you switch networks.
- Check the IP printed when you run `npm run dev` in `server/`
- Update `EXPO_PUBLIC_API_URL` in root `.env` to match
- Restart `npm run web`

### `MongoDB connection error: ENOTFOUND`
- Your MongoDB Atlas cluster may be **paused** (free tier auto-pauses). Go to Atlas → Resume cluster.
- Or your current IP isn't whitelisted. Go to **Network Access** → add `0.0.0.0/0`.

### `querySrv ENOTFOUND`
- DNS lookup for Atlas failed. Check you have internet, or switch to local MongoDB (`mongodb://localhost:27017/splitkaro`).

### `getEnforcing` TypeError on web
- A native-only library is being imported on web. All native imports in `App.js`, `notificationSetup.js`, and `imagePicker.js` are already guarded with `Platform.OS` checks. Make sure you haven't added new static imports of `@react-native-firebase/*` outside those guards.

### Push notifications not working
- Push notifications require a **native build** (not Expo Go or web).
- Make sure `google-services.json` (Android) and `GoogleService-Info.plist` (iOS) are in the project root.
- Run `npx expo prebuild --clean` then `expo run:android` or `expo run:ios`.

---

## License

MIT
