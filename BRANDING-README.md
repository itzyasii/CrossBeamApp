# CrossBeam branding integration

Extract the contents into the root of the CrossBeam repository (overwrite named files). The archive replaces the launch component and artwork and adds an idempotent script for configuration. Keep your current source changes committed or backed up before extracting.

```powershell
node apply-branding.cjs
npx expo prebuild --platform android --no-install
npm run typecheck
npm run lint
cd android
.\gradlew assembleDebug
cd ..
```

Inspect and commit the generated native resources together with the assets and configuration before running CI. Do not use `--clean` (the repository contains custom native changes).

The native system splash remains a short icon screen; the branded full-screen motion starts once React Native draws, for both mobile and TV. The launcher tile itself is static and launcher-controlled. No new dependencies. Reduced motion bypasses the animation; failed image decoding has a bounded fallback. The existing shared transfer loading animation remains unchanged to preserve its motion geometry.

Artwork: 320x180 TV banner, 160x160 TV icon, 1024px app icon and adaptive foreground, 512px native splash mark, compressed 720x1280 and 1280x720 launch artwork.
