# Licences and provenance

The app's own code is MIT-licensed (see `../../LICENSE`), from bible-rs. Everything else that ships
inside the app is listed here with where it came from.

## Quran text, transliteration and translations

`data/translations/*.bbl` are made from `../data/quran.json` by
`cargo run -p bible-core --example quran_bbl`.

- Arabic (`ar`): Tanzil Quran Text, Copyright (C) 2007-2021 Tanzil Project, CC BY 3.0
  (https://tanzil.net). The text is not changed.
- Transliteration and the 16 English translations: from https://tanzil.net/trans, each credited to
  its translator in the app. They may be used for non-commercial purposes only, so the app is free.

## Fonts — SIL Open Font License 1.1

| Font | Use | Source | Licence |
|---|---|---|---|
| Literata (variable, roman + italic) | Scripture text | github.com/google/fonts `ofl/literata` | [OFL-Literata.txt](../crates/app/assets/fonts/OFL-Literata.txt) |
| Inter (variable) | Interface | github.com/google/fonts `ofl/inter` | [OFL-Inter.txt](../crates/app/assets/fonts/OFL-Inter.txt) |
| Inter Medium, Inter SemiBold (static instances of the variable Inter, made with `fonttools varLib.instancer`, wght 500/600, opsz 14) | Interface, verse numbers | derived from the above | [OFL-Inter.txt](../crates/app/assets/fonts/OFL-Inter.txt) |

egui's default fonts (Ubuntu-Light, Hack, Noto Emoji, emoji-icon-font; OFL/Apache/MIT) remain as
fallbacks for symbols.

## Test fixtures

Every importer and online-provider test uses public-domain wording (mostly KJV) in the *format*
of the source being tested (OSIS, Zefania, SWORD, ESV API text, API.Bible JSON). No copyrighted
Bible text appears anywhere in this repository.
