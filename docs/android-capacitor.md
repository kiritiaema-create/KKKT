# Android packaging

The Android app is a Capacitor shell around the existing MetaWave Gospel Next.js app. It does not package the unrelated legacy KKKT app.

## Requirements

- Node.js and npm
- Java 21 (the current Android build uses the JDK configured by `JAVA_HOME`)
- Android Studio with the Android SDK, SDK Platform, and SDK Build-Tools installed
- A deployed HTTPS URL for the web app, or a development server reachable by the emulator/device

Capacitor is configured in `web/capacitor.config.ts` with app ID `com.metawave.gospel`. The app uses `CAPACITOR_SERVER_URL` so the native shell can load the same deployed Next.js/Supabase application. Use the URL of the current Gospel deployment (the legacy `metawave.vercel.app` deployment must first be updated); sync now fails rather than producing a blank native app when this value is missing. Do not put Supabase service-role credentials in this configuration.

## Generate and sync Android

From PowerShell at the repository root:

```powershell
cd web
npm ci
$env:CAPACITOR_SERVER_URL = "https://your-deployed-metawave-url.example"
npx cap add android
npx cap sync android
```

For local development with an Android emulator, start the web app first and use the emulator host alias:

```powershell
cd web
$env:NEXT_PUBLIC_SUPABASE_URL = "https://YOUR_PROJECT.supabase.co"
$env:NEXT_PUBLIC_SUPABASE_ANON_KEY = "YOUR_PUBLIC_ANON_KEY"
npm run dev
```

In another PowerShell window:

```powershell
cd web
$env:CAPACITOR_SERVER_URL = "http://10.0.2.2:3000"
npx cap sync android
```

`10.0.2.2` points an Android emulator to the Windows host. A physical device must use the computer's LAN IP and allow the dev server through the firewall. The local HTTP URL is for development only.

## Build a debug APK

After Android Studio has installed the SDK and accepted licenses:

```powershell
cd web
$env:CAPACITOR_SERVER_URL = "https://your-deployed-metawave-url.example"
npx cap sync android
npm run android:build:debug
```

The debug APK is written to:

```text
web\android\app\build\outputs\apk\debug\app-debug.apk
```

## Offline behavior

- The catalog refreshes from Supabase while online and saves approved-track metadata in IndexedDB. If refresh fails, it displays the saved catalog and identifies that network playback is unavailable.
- Select **Download** on an approved public track while online. Web browsers save audio blobs in IndexedDB; Android saves audio files in the app-private Capacitor Filesystem directory. Signed media URLs are not written into the catalog cache.
- **Offline downloads** lists saved tracks and plays their local audio. Tracks can be removed to reclaim storage. Browser quota and download errors are shown in the UI.
- The service worker caches the catalog/downloads app pages and Next static chunks after an online visit. Launch the deployed app online once and open Catalog and Offline downloads before relying on offline navigation. Web app/API authentication, moderation, and refresh still require connectivity; the APK also needs one initial online load to install its service worker and cache the app shell.
- Android offline downloads stay in app-private storage and are removed if the app is uninstalled. There is no background auto-download.

The APK is unsigned for release distribution. Release signing, Play Store publication, and iOS packaging are separate tasks and are not configured by this repository change.
