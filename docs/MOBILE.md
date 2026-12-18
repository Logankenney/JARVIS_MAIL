# Mobile: iPhone and Android

Controlled document **JM-012** · Rev 0

## Today: install the app (no store needed)
- **iPhone**: open the Jarvis Mail address in Safari, Share, Add to Home Screen.
- **Android**: open it in Chrome, menu, Install app.
It opens full screen, works offline for the app shell, and never caches mail.

## Store builds (same code, Capacitor)
Needs a Mac with Xcode for iOS and Android Studio for Android.
```bash
npm i -D @capacitor/cli @capacitor/core @capacitor/ios @capacitor/android   # only in mobile builds
cd mobile && npx cap add ios && npx cap add android && npx cap sync
npx cap open ios        # sign with your Apple Developer team, then Archive
npx cap open android    # Build > Generate Signed Bundle
```
`mobile/capacitor.config.json` already sets: https scheme, no clear-text traffic, no mixed content, no web debugging in
release, app-bound domains on iOS.
Store checklist: privacy labels (mail data stays on device and your server; no tracking), App Store and Play data-safety forms,
and a support URL on mentisveritas.com.
