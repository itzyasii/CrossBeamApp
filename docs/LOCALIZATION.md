# Localization

CrossBeam supports a system-language default and persistent manual language selection. UI strings are bundled offline; unsupported or missing translations fall back to English. The initial catalog covers navigation, core pairing/approval actions, selected Settings and History controls, and onboarding headings. Native Always Ready and approval surfaces use Android string resources and a persistent native preference. No files, device identities, transfer protocol fields or stored paths are translated.

## Remaining work before declaring full localization

- Complete all settings descriptions, onboarding details, error and accessibility messages, dynamic history statuses and pluralization.
- Translate legal documents with appropriate review; the current canonical policy remains English.
- Finish native notification bodies and other OS-facing surfaces, including widgets/shortcuts.
- Validate RTL layout mirroring, directional icons, D-pad navigation, mixed-script filenames and font rendering on physical TV/mobile hardware.
- Review translations with native speakers and add screenshot/runtime tests.

The locale registry (`src/i18n/registry.ts`) defines 47 target locales, including separate Punjabi scripts, Spanish and Portuguese regional variants, and Traditional Chinese. Only the original seven are currently selectable; planned entries must remain disabled until their UI and native resource coverage is ready. `dictionaries.ts` stores translations by locale and English source key, preserving the initial 110 keys. Settings uses an expandable list with mobile search and TV focusable rows. New app-owned copy should use Message or useLanguage().t; never apply translation to user content.

## Expansion sequence

1. Extract remaining app-owned strings by module: Home, Devices, pairing, transfers/approvals, History, Settings, onboarding, About and bug reporting.
2. Complete priority locales (bn, id, vi, fil, th, de, fr, it), then remaining South Asian, Southeast Asian, EU and South American locales, then ja, ko, tr, ru, uk, fa, zh-Hant. Treat regional/script variants as distinct.
3. Add corresponding Android resource qualifiers and native locale normalization before enabling each locale. Test approval and foreground service text when JS is inactive.
4. Add per-locale coverage and placeholder tests, device-locale resolution tests, and mobile/TV runtime checks. Review translations and RTL with native speakers.
5. Keep English fallback for genuinely missing strings, but do not count fallback as translation coverage.
