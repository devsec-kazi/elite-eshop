# Elite Convocation — Firebase Setup & Deployment Guide

This guide walks through connecting your own production Firebase project, updating business details, and deploying to Firebase Hosting.

## 1. Edit Business Details
Open `src/config/business.ts` to customize:
- Showroom address (`addressEn`, `addressBn`)
- Phone & WhatsApp digits (`phone`, `whatsappDigits`)
- bKash, Nagad, and Rocket merchant numbers (`payments`)
- Dhaka & Outside-Dhaka delivery fees (`delivery`)

## 2. Firebase Project Setup
1. Open the [Firebase Console](https://console.firebase.google.com/) and select your project (currently configured in `firebase-applet-config.json`).
2. Enable **Authentication** → **Sign-in method** → enable **Google** (and optionally **Phone** for SMS OTP if deploying on Blaze plan).
3. Enable **Firestore Database** and **Storage**.
4. Deploy the security rules included in `firestore.rules`:
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase init hosting firestore
   firebase deploy --only firestore:rules
   ```

## 3. Environment Variables & Production Build
If moving config values into Vite environment variables (`.env.local`), prefix public client variables with `VITE_` (never place secrets in `VITE_*`).

Build and deploy the application to Firebase Hosting:
```bash
npm run build
firebase deploy --only hosting
```
