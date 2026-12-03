# Localization

CrossBeam supports a system-language default and persistent manual language selection. UI strings are bundled offline; unsupported or missing translations fall back to English. The initial catalog covers navigation, core pairing/approval actions, selected Settings and History controls, and onboarding headings. Native Always Ready and approval surfaces use Android string resources and a persistent native preference. No files, device identities, transfer protocol fields or stored paths are translated.

## Remaining work before declaring full localization
- Complete all settings descriptions, onboarding details, error and accessibility messages, dynamic history statuses and pluralization.
- Translate legal documents with appropriate review; the current canonical policy remains English.
- Finish native notification bodies and other OS-facing surfaces, including widgets/shortcuts.
- Validate RTL layout mirroring, directional icons, D-pad navigation, mixed-script filenames and font rendering on physical TV/mobile hardware.
- Review translations with native speakers and add screenshot/runtime tests.

Catalog rows use source English text followed by es, pt-BR, ar, ur, hi, zh-Hans. New app-owned copy should use Message or useLanguage().t; never apply translation to user content.
