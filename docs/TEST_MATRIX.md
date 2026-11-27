# CrossBeam release test matrix

| Area | Required coverage |
| --- | --- |
| Pairing | Valid, expired, malformed, wrong-app, replayed, and altered QR payloads |
| Discovery | Same Wi-Fi without internet, wired Android TV, Wi-Fi Direct, denied optional permissions, duplicate device names, network switch, device timeout |
| Files | Image, video, audio, PDF, text/link, zero-byte file, Unicode name, duplicate name, multi-file batch |
| Size | Small files, 1 GB+, configured maximum, insufficient receiver storage |
| Lifecycle | Foreground, background, locked screen, process restart, service timeout, cancellation |
| Integrity | Truncated stream, wrong checksum, interrupted chunk, retry, resumable checkpoint cleanup |
| Share target | Gallery single/multiple, Files app including a text file, browser link/text, `ClipData` only, cold and warm launches, unsupported or revoked URI |
| Android launcher | Long-press and home-screen widget Send, Receive, and History, from a cold launch and an existing task |
| Security | Unknown sender rejection, trusted-device removal, malformed headers, path traversal filenames |
| TV | Phone-to-TV and TV-to-phone from History, D-pad only, approval and Back behavior, QR visibility at distance, 720p/1080p/4K, low-RAM device |
| Accessibility | TalkBack labels, focus order, font scaling, contrast, reduced motion expectations |

Record the device model, Android version, sender/receiver roles, transport, file set, result, logs, and reproduction steps for every failure.

For a multi-file run, send two files with the same name and different contents plus an empty file. Open every saved file from History and compare its SHA-256 hash with the source. Interrupt a second run after the first file is committed, retry from the sender, and confirm the receiver keeps the original copy and saves the remaining files.

On a 1 GB or 1.5 GB Android TV, capture `adb shell dumpsys meminfo com.crossbeam.app` after launch, after opening QR and History, during a large transfer, and after returning to Home. Include graphics and total PSS figures with the test results.
