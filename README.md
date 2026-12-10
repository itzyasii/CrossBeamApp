<div align="center">
  <img src="assets/AppIcon.png" alt="CrossBeam" width="112" />
  <h1>CrossBeam</h1>
  <p><strong>From your phone to the big screen. From one device to another.</strong></p>
  <p>Direct, local-first file sharing for Android phones, tablets, Android TV and Google TV.</p>
  <img src="assets/tv_banner_xhdpi.png" alt="CrossBeam crystalline blue branding" width="440" />
  <br /><br />

![Platform](https://img.shields.io/badge/Android-Mobile%20%26%20TV-3DDC84)
![React Native](https://img.shields.io/badge/React%20Native-0.83-61DAFB)
![Expo](https://img.shields.io/badge/Expo-SDK%2055-111827)
![Language](https://img.shields.io/badge/TypeScript%20%2B%20Kotlin-Native-3178C6)
![Status](https://img.shields.io/badge/Status-Pre--release-167EAA)

[Features](#features) · [Always Ready](#always-ready-for-tv) · [Security](#privacy-and-security) · [Installation](#installation) · [Development](#development)
</div>

---

## What is CrossBeam?

CrossBeam lets nearby devices exchange photos, videos, audio, documents and other files directly over a local connection. No CrossBeam account, developer-operated transfer server or cloud upload is needed.

**Router-free sharing:** on compatible Android phones and Android TVs, Wi-Fi Direct creates a private device-to-device Wi-Fi link. Keep the Wi-Fi radio enabled on both devices, but you do **not** need to join a router, share a hotspot, or have internet/mobile data. The Wi-Fi radio being completely switched off is different: Wi-Fi Direct cannot operate while it is off. TV support depends on the TV's Wi-Fi hardware and Android firmware.

CrossBeam is actively developed for **Android mobile and Android TV / Google TV**. The TV experience is a first-class interface, not simply a stretched phone screen. The project is in pre-release development; implemented functionality and release-tested functionality are not interchangeable.

## Features

### Android mobile

- Send and receive single files or multi-file batches using the Android system document picker.
- Discover nearby receivers, select a device directly or scan its CrossBeam QR code.
- Display a receive QR code for another phone to scan.
- Import files, media, text and links from Android's system share sheet.
- Bookmark nearby devices and send to saved recipients without repeating the entire selection flow.
- Turn nearby discovery on or off from Home; refresh device lists and history with a branded elastic pull gesture.
- View transfer progress, cancel active transfers and retry eligible failed transfers from History.
- Search history by file or device, filter sent/received/active transfers, expand batches and open or share available received files.
- Use launcher shortcuts and Android home-screen widgets for quick access, including QR scanning.
- Personalize the device name, optional profile photo and profile visibility.
- Choose system, light or dark appearance; configure sounds, haptics, sharing alerts and metered-network behavior.
- Optionally protect app access with the device's biometric authentication or screen-lock credential.

### Android TV and Google TV

- Dedicated landscape layouts, persistent navigation rail, D-pad navigation and visible focus states.
- TV launcher icon and Leanback launcher banner; no touchscreen or camera is required to receive files.
- Large, renewable pairing QR code on Home with a branded frame, center badge and high-contrast scanning surface.
- Automatic QR hiding after inactivity, configurable default visibility and manual reveal. A hidden code is replaced with decorative artwork, not a blurred live token.
- Receive files from a phone through QR pairing or nearby discovery, with explicit approval for unknown senders.
- Open received files or their containing folder when an appropriate Android viewer or file manager is installed.
- Recently received file shortcuts on Home, with configurable display duration (5, 10, 15 or 30 seconds).
- Browse transfer history and send available received files back to another device.
- TV-specific setup, profile name and visibility, themes, remote sounds, incoming transfer sounds and optional keep-awake behavior while CrossBeam is open.
- **Always Ready** background receiving, optional boot recovery and optional floating transfer approval requests.

### Shared experience

- Device discovery using Android NSD / DNS-SD on local Wi-Fi or Ethernet; Bluetooth LE assists discovery and Wi-Fi Direct provides an alternative route on supported devices.
- Direct TCP file streaming, with chunk acknowledgements, byte-level progress and SHA-256 integrity verification.
- Receiver approval showing the sender, filenames, file count, size and available storage information.
- Cryptographically authenticated sender recognition and explicitly authorized future auto-acceptance.
- Local transfer history, per-file outcomes, duplicate filename handling and interrupted-transfer recovery.
- Branded onboarding, crystalline launcher assets, animated mobile and TV splash screens, QR scanner beam, focus/press transitions and reduced-motion awareness.
- Diagnostics, in-app privacy and terms information, and bug-report composition through an external email app.

### Device compatibility

| Capability                               | Android mobile | Android TV / Google TV                          |
| ---------------------------------------- | -------------- | ----------------------------------------------- |
| Local discovery and file transfer        | Implemented    | Implemented                                     |
| Display receive QR                       | Implemented    | Implemented                                     |
| Scan QR using camera                     | Implemented    | Not required                                    |
| System share target                      | Implemented    | Not a primary TV flow                           |
| Send selected files                      | System picker  | Available received files / supported send flows |
| Saved devices and trusted senders        | Implemented    | Implemented                                     |
| Transfer history, retry and file opening | Implemented    | Implemented                                     |
| Touch and gesture navigation             | Implemented    | Remote-first                                    |
| Always Ready receiver                    | Not offered    | Opt-in                                          |
| Boot recovery                            | Not offered    | Opt-in                                          |
| Floating approvals over other apps       | Not offered    | Opt-in; permission and firmware dependent       |

The table describes implementation scope, not a certification of every Android version, TV model or network configuration.

## Always Ready for TV

Always Ready is an optional native Android foreground receiver designed to keep a TV available even when the CrossBeam interface is minimized. It does not depend on a permanently mounted React Native screen.

Enable it during TV onboarding or from **Settings → Always Ready**.

| Option                     | Behavior                                                                                                              |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Always Ready               | Runs a connected-device foreground service, maintains the local receiver and advertises availability.                 |
| Trusted senders            | Automatically accepts a previously authorized sender when its verified device identity and key fingerprint match.     |
| Start after TV reboot      | Attempts to restore the enabled service after Android completes boot. Separately opt-in.                              |
| Floating approval requests | Shows a native, remote-operable approval panel over other TV apps when display-over-other-apps permission is granted. |
| Transfer notifications     | Native foreground-service and transfer-result notifications provide status; actual visibility depends on TV firmware. |
| Native history             | The receiver persists its own incoming transfer records into local SQLite so the UI can reload them later.            |

The floating panel shows sender information, file count, size, selected filenames and an approximately two-minute approval countdown. It supports **Accept** and **Decline**, defaults focus to Decline, and dismisses after a decision, cancellation, timeout or return to the foreground. Standard notifications remain a fallback. Permanent trust is authorized through the in-app approval dialog, not the floating panel.

Network callbacks refresh local availability after Wi-Fi/Ethernet changes. A sender must still be reachable on the new network. The service is designed to survive ordinary task removal, but Android, manufacturer power management, standby, network loss and force-stop can interrupt it. Boot recovery does not bypass force-stop or OS restrictions.

Background trusted transfers have been exercised in development. Floating approval behavior, reboot recovery, physical-TV compatibility and notification presentation require broader testing.

## Privacy and security

CrossBeam's current architecture does not include a developer-operated account system, file relay, advertising SDK or analytics SDK. User-selected data is sent to the selected receiver. Settings, trusted identities and transfer records are maintained locally. Optional bug reports leave the device only through the user's chosen email flow.

### What is protected today

- **Receiver consent:** unknown senders require explicit acceptance.
- **Sender identity:** newer Android peers use a random challenge and ECDSA P-256 signature with an Android Keystore-backed private key. The receiver verifies the signed transfer metadata and derives a SHA-256 public-key fingerprint.
- **Trusted senders:** the in-app **Accept & always allow** action saves the verified identity after successful reception; future auto-acceptance requires a matching fingerprint. Saving a device for convenience is not the same as granting auto-acceptance. Remove trust to revoke future automatic approval.
- **QR pairing:** time-limited native pairing tokens, payload validation and local endpoint verification.
- **File integrity:** SHA-256 checksums, validated file headers and transfer limits, chunk/commit acknowledgements, safe filename handling, duplicate-name resolution and temporary-file staging.
- **Local privacy controls:** profile visibility, app lock on supported mobile devices, history clearing and remembered-device removal.

### Important security limitations

**Android file transfers are not currently end-to-end encrypted.** The authenticated sender protocol and checksum verification are not substitutes for encrypted transport or mutual authentication. Older peers may use a legacy protocol requiring manual consent; they cannot establish authenticated auto-acceptance. Share only with people and on networks you trust. Initial trust depends on the recipient's decision, and a displayed device name alone is not proof of identity.

Authenticated transport encryption is a future development priority. CrossBeam makes no claim of independent security certification, anonymity or absolute protection against hostile networks.

## How transfers work

1. Connect both devices to the same reachable Wi-Fi/Ethernet network, or use a supported Wi-Fi Direct route.
2. Open CrossBeam on the receiver, or enable Always Ready on the TV.
3. On the sending phone, choose files or share them from another Android app.
4. Select the nearby receiver or scan its QR code, then confirm the destination.
5. The receiver accepts or declines; previously authorized authenticated senders may be accepted automatically.
6. CrossBeam streams files, verifies checksums and waits for receiver commit acknowledgements before reporting completion.
7. View the result in History, open available received files or retry eligible outstanding files.

On newer Android versions, received files are published through MediaStore into the Downloads/CrossBeam hierarchy, organized by file type. Older Android versions and permission conditions may use app-specific storage.

A completed transfer does not imply that every media type can be played on a particular TV; file opening depends on installed viewers and supported formats.

## Installation

CrossBeam is **not yet published on Google Play**. Use an available [GitHub release](https://github.com/itzyasii/CrossBeamApp/releases), a manually generated [CI test APK](https://github.com/itzyasii/CrossBeamApp/actions/workflows/ci.yml), or build from the repository while it is accessible.

The CI test APK is a self-contained release-mode build with an embedded JS bundle and native libraries for ARMv7, ARM64, x86 and x86_64. It does not need Metro. It is intended for internal testing and currently uses the repository debug signing key unless private release signing is configured. Do not treat that certificate as a secure public-distribution identity.

Android TV users can sideload an APK using ADB:

```sh
adb devices -l
adb -s DEVICE_SERIAL install -r app-release.apk
```

Install the same compatible app version on each device for the best testing experience. Updates require matching signing certificates and a compatible version code. A production Play Store build will use appropriate release signing and may not install over a debug-signed package.

## Development

### Stack

| Layer                   | Technology                                              |
| ----------------------- | ------------------------------------------------------- |
| UI                      | React 19.2, React Native 0.83, Expo SDK 55              |
| Language                | TypeScript and Kotlin                                   |
| Native bridge           | Custom Expo module in `modules/crossbeam-native`        |
| Animation               | Reanimated, React Native Animated, Gesture Handler, SVG |
| State and persistence   | Zustand, Expo SQLite, AsyncStorage                      |
| Discovery and transport | Android NSD, BLE, Wi-Fi Direct and TCP sockets          |
| Identity and integrity  | Android Keystore, ECDSA P-256, SHA-256                  |
| Builds and validation   | Gradle, GitHub Actions, EAS, TypeScript, ESLint, Jest   |

Use Node.js 20, JDK 17 and Android SDK tooling compatible with the checked-in Gradle configuration. Android development requires the Android SDK, platform-tools and appropriate device/emulator images.

```sh
git clone https://github.com/itzyasii/CrossBeamApp.git
cd CrossBeamApp
npm ci --legacy-peer-deps
npx expo prebuild --platform android --no-install
npm run dev:android
```

CrossBeam requires its native module; Expo Go alone cannot run its file-transfer engine. Start Metro separately for an installed development build:

```sh
npx expo start --dev-client --clear
```

On Windows, to build the debug APK using the native project:

```powershell
cd android
.\gradlew assembleDebug
cd ..
adb -s DEVICE_SERIAL install -r android\app\build\outputs\apk\debug\app-debug.apk
```

### Architecture

```text
React Native mobile / TV UI
          |
TypeScript hooks, state and services
          |
Custom Expo native module
          |
Kotlin CrossBeamEngine
  |           |            |
Discovery   TCP transfer   Sender authentication
  |           |            |
Always Ready service / boot receiver / TV approval overlay
          |
Local SQLite history + trusted devices
```

The native engine owns discovery, network sockets, approval decisions and streaming. Always Ready keeps the receiver lifecycle independent of the UI while enabled. Native receipt history and JavaScript use the local database; shared journal mode and lock handling are intended to reduce contention.

### Project layout

```text
android/                     Android application and build configuration
assets/                      Branding, launcher, splash and QR assets
modules/crossbeam-native/    Native networking, security and platform bridge
plugins/                     Expo Android release and TV configuration
src/components/              Shared UI, animations and approval dialogs
src/screens/                 Mobile and TV screens
src/hooks/                   Discovery, permissions, transfers and lifecycle
src/services/                Platform and transfer coordination
src/store/                   Local state and SQLite persistence
docs/                        Test matrix and release preparation
store-listing/               Draft Google Play listing and policy material
.github/workflows/            Manual and tag-triggered Android validation
```

### Checks and release workflow

```sh
npm run typecheck
npm run lint
npm test
npm run android:lint
```

Every push to `main` automatically runs the CI workflow: TypeScript typechecking, ESLint, unit tests, Expo SDK dependency validation, Android native prebuild consistency and Android release lint. APK generation is deliberately separate and runs only when manually dispatched from the Actions tab. The manual Android APK build prepares the native project, builds a universal standalone APK, verifies its signature, embedded payload, supported ABIs and key manifest components, then uploads the APK as a 14-day artifact. Neither ordinary pushes nor tags trigger APK generation.

For production Android App Bundle preparation, see the [Play Store release checklist](docs/PLAY_STORE_RELEASE_CHECKLIST.md). Release signing credentials must remain private. A successful CI build is not a substitute for testing the installed release on actual phones and TVs.

## Current status and roadmap

| Area                                    | Status                                                                                  |
| --------------------------------------- | --------------------------------------------------------------------------------------- |
| Android mobile and TV transfer engine   | Implemented; development testing underway                                               |
| QR pairing and nearby discovery         | Implemented; broader device and network testing pending                                 |
| Trusted senders and Always Ready        | Implemented; background transfer development tests performed                            |
| TV floating approvals and boot recovery | Implemented; device validation pending                                                  |
| Release build and branding              | Configured; full release smoke testing pending                                          |
| Authenticated transport encryption      | Future                                                                                  |
| iOS                                     | Future platform; exploratory native code exists, not an active supported release target |
| Google Play publication                 | Planned; not yet available                                                              |

Remaining work includes testing physical TVs, Wi-Fi Direct compatibility, interruption/recovery, permission denial, low storage, low-memory devices, long-running receivers, overlay availability, accessibility, release-only behavior and store requirements. See the [test matrix](docs/TEST_MATRIX.md) and [emulator LAN testing guide](docs/GOOGLE_TV_EMULATOR_LAN_TEST.md).

## Repository availability and licensing

CrossBeam is currently developed in a publicly visible repository. The maintainer intends to make the source repository private after release. Public visibility does not itself grant an open-source license. This README does not grant additional permissions or revoke any rights previously granted under an applicable license. No standalone license file is present in the current repository; contact the maintainer for licensing questions.

For reproducible bugs, use [GitHub Issues](https://github.com/itzyasii/CrossBeamApp/issues) while the repository remains accessible, or use the in-app bug-report flow. Include the Android version, phone/TV model, app version, network type, expected behavior and relevant logs with personal information removed.

---

<div align="center">
  <strong>CrossBeam · Your devices. Your network. Your files.</strong>
</div>
