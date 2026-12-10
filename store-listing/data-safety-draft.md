# Data Safety working draft

Implementation-derived guidance only. Complete the Play Console questionnaire against the final signed AAB, its merged manifest, runtime behavior and every bundled SDK. This draft does not establish a final Data Safety declaration.

| Area                         | Current implementation                                                                                                                                                                                                                            |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accounts                     | No developer-operated account or login system.                                                                                                                                                                                                    |
| Ads and analytics            | No advertising or analytics SDKs currently configured.                                                                                                                                                                                            |
| Cloud storage and relay      | No developer-operated file storage or transfer relay.                                                                                                                                                                                             |
| Selected content             | Files, photos, videos, audio, text and links are processed locally and intentionally sent to the receiver chosen by the user.                                                                                                                     |
| Device information           | Nearby device names, addresses, discovery metadata and trusted identities are processed locally; relevant information is exchanged with peers for discovery, pairing and transfers.                                                               |
| Optional profile             | Device name and optional profile photo are stored locally and may be shared with nearby peers according to profile visibility settings.                                                                                                           |
| Location-related permissions | Used where Android requires them for nearby discovery; no developer location collection is implemented.                                                                                                                                           |
| Camera                       | Used for pairing QR scanning, not for developer collection of camera images.                                                                                                                                                                      |
| History and preferences      | Transfer records, saved devices, language and appearance settings remain on-device.                                                                                                                                                               |
| Device authentication        | Uses supported OS authentication; no developer collection of biometric templates is implemented.                                                                                                                                                  |
| Background receiving         | Optional TV foreground service, reboot recovery, notifications and floating approvals; these do not require a developer server.                                                                                                                   |
| Bug reporting                | User-initiated external email or copied report. App version, build and platform details are prefilled; users review the report before sending. Treat developer receipt of email and any user-added content separately when reviewing disclosures. |
| Security                     | Sender authentication and SHA-256 file integrity checks do not encrypt file transport. Do not claim all data is encrypted in transit or end-to-end encrypted.                                                                                     |
| Local deletion               | Users can clear app data/history and remove remembered devices. Files published to shared storage may remain after clearing app data or uninstalling.                                                                                             |

## Review before publication

- Confirm actual network traffic, third-party SDK behavior and all permissions in the final build.
- Assess user-directed peer-to-peer sharing and optional email reporting against the current Play Console definitions and exemptions.
- Ensure the published privacy policy and Data Safety responses agree with the final app.
- Review foreground service, boot recovery and overlay permissions in the applicable Play Console declarations.
