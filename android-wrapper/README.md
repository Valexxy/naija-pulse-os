# NAIJA PULSE OS — Android PWA Wrapper

This directory provides two open-source Android wrappers pointing directly to your Vercel deployment (`https://naija-pulse-os.vercel.app`) so Web + Android share the exact same backend, Service Worker (`sw.js`), and PWA features:

## Option 1: Trusted Web Activity (TWA) via Google Bubblewrap (Recommended, ~2MB APK)
1. Install Bubblewrap:
   ```bash
   npm i -g @bubblewrap/cli
   ```
2. Build signed Android APK / Play Store `.aab` from `twa-manifest.json`:
   ```bash
   cd android-wrapper
   npx @bubblewrap/cli build
   ```

## Option 2: Capacitor Android Wrapper
1. Install Capacitor:
   ```bash
   npm i @capacitor/core @capacitor/cli @capacitor/android
   npx cap add android
   npx cap open android
   ```
