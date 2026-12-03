# Reviewer instructions

CrossBeam does not require an account, subscription or external transfer server. Full review requires two compatible devices on the same reachable local network: an Android phone/tablet and another Android device or Android TV / Google TV. No login credentials are required.

## Basic file sharing

1. Install the same compatible CrossBeam build on both devices.
2. Open CrossBeam on both devices and grant the nearby-device permissions requested by the Android version. Grant camera access when testing QR scanning.
3. On the sending phone, choose Send and select a small non-sensitive sample file, or share a file to CrossBeam from Gallery or Files.
4. Select the nearby receiver, or scan the receive QR code displayed by the other device. Confirm the destination.
5. Accept the incoming request on the receiver.
6. Verify transfer progress, completion, saved output and History. Test opening the received file if a compatible viewer is installed.
7. Repeat with a small batch. Test declining an incoming request and removing a remembered device.

If multicast discovery is restricted by the review network, try a private Wi-Fi network or hotspot shared by both devices, with client isolation disabled. QR pairing still requires a reachable network path.

## Android TV / Google TV

- Navigate Home, Devices, History and Settings using only the D-pad remote.
- Scan the TV's receive QR code using the phone. Test manual hiding and revealing.
- Receive a sample file and inspect the recent-file shortcut and History.
- Test sending an available received file back from TV History.
- No camera or touchscreen is required on the TV.

## Optional Always Ready receiver (TV)

1. Open Settings and enable Always Ready. Grant any permissions required by the feature.
2. Minimize CrossBeam and open another TV app. Send a small file from the phone.
3. For an unknown sender, review and accept or decline the request using the available approval surface.
4. To test floating approval requests, enable the optional setting and grant display-over-other-apps permission if supported.
5. To test automatic receiving, explicitly authorize a verified sender in the in-app approval dialog, complete the transfer, then repeat.
6. Optionally enable Start after TV reboot and restart the TV. Verify discovery and receiving after the device and network become ready.
7. Disable Always Ready or revoke sender trust to verify the corresponding controls.

Background behavior depends on Android firmware, network reachability and OS restrictions. Force-stop is not equivalent to ordinary minimizing.

## Preferences and accessibility

- Switch between light, dark and system appearance.
- In Settings > Language, choose one of the available languages, return to Home and restart the app to check persistence. Some interface strings fall back to English; legal documents are currently canonical English.
- Test optional profile visibility and supported mobile app authentication.
- Use Report a bug to inspect the optional external email composition flow; sending a report is not required for review.
