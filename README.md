# Hanif

Hanif is an Android prayer-times app for Uzbek speakers. It is being developed with Uzbek Latin and Cyrillic script options, Hanafi Asr calculation, and a Qibla compass.

## Current features

- Choose Uzbek Latin or Cyrillic on first launch.
- Use the device location or search for a city to set prayer-time coordinates.
- View today's prayer times and a live countdown to the next prayer.
- Open a Qibla screen that shows the bearing to the Kaaba and follows the phone's compass heading.
- Store the selected language and location on the device.

## Prayer-time calculation

Prayer times are calculated on the device with the [`adhan`](https://github.com/batoulapps/adhan-js) JavaScript library. The current code uses `CalculationMethod.Other()` with Fajr at 15.5°, Isha at 15.5°, Hanafi Asr, and a four-minute Maghrib adjustment. These are the app's current settings; they should be compared against a trusted local timetable before treating the results as authoritative.

City search uses the Open-Meteo geocoding API and requires an internet connection. Prayer-time calculation itself uses the selected coordinates locally.

## Run the app

Requirements: Node.js and npm.

```sh
npm install
npx expo start
```

Open Expo Go on an Android phone and scan the QR code. If the phone cannot reach the development server on the local network, try:

```sh
npx expo start --tunnel
```

## Project structure

- `src/app/index.tsx` — language and location setup, prayer times, and countdown.
- `src/app/qibla.tsx` — Qibla bearing and device compass screen.
- `app.json` — Expo app configuration and location permission text.
- `eas.json` — EAS Build profiles.

The Qibla pointer needs a device with a compass sensor. Expo Go and emulators may behave differently from a standalone Android build, so check the compass on a physical phone.

## Built with

Expo SDK 58, React Native, Expo Router, Expo Location, AsyncStorage, `adhan`, and `lucide-react-native`.

Copyright © 2026 Shohjahon O'ktamov.
All rights reserved.
You may view and run this project solely to evaluate my MIT Maker Portfolio submission. No other permission to use, copy, modify, or redistribute the code or assets is granted.

This project is proprietary. See [LICENSE](LICENSE).
