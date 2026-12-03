<p align="center">
  <img src="brand/final/mac-256.png" width="128" height="128" alt="Quran app icon">
</p>

<h1 align="center">Quran for Mac</h1>

<p align="center">
  A fast, native Quran reader for the Mac, and the same reader on the web.<br>
  The Arabic, a transliteration and 16 English translations, verse by verse, with recitation.
</p>

<p align="center">
  <a href="https://simplymyquran.com/download"><b>Download for Mac</b></a> ·
  <a href="https://simplymyquran.com/read">Read on the web</a> ·
  <a href="https://github.com/amorryy/simplymyquran/releases">Releases</a>
</p>

<p align="center">
  Free · Apple silicon · macOS 11 or later · Signed and notarized by Apple
</p>

![Al-Kahf in the Mac app, light theme, with the surah list open](docs/screenshots/reader.png)

<table>
<tr>
<td><img src="docs/screenshots/dark.png" alt="Yaseen in the dark theme"></td>
<td><img src="docs/screenshots/sepia.png" alt="Ar-Rahman in the sepia theme"></td>
</tr>
<tr>
<td><img src="docs/screenshots/palette.png" alt="⌘K: type baqara 255 to go to Ayatul Kursi"></td>
<td><img src="docs/screenshots/search.png" alt="Search as you type: mercy, 143 verses in 40 surahs"></td>
</tr>
<tr>
<td><img src="docs/screenshots/parallel.png" alt="Al-Ikhlas in Saheeh International and Pickthall side by side"></td>
<td><img src="docs/screenshots/shortcuts.png" alt="The keyboard shortcuts overlay"></td>
</tr>
</table>

## Features

- **The whole Quran, offline.** 114 surahs and 6,236 verses: the Arabic in Amiri Quran, set right
  to left, a transliteration under it, and the translation under that.
- **16 English translations built in**, from Saheeh International, Pickthall and Yusuf Ali to The
  Clear Quran, Hilali & Khan and Wahiduddin Khan. Switch with ⌘1 to ⌘9, read two side by side, or
  compare one verse across all of them.
- **Recitation by eight reciters**, verse by verse. The verse being recited is marked, and the
  reader follows it.
- **Go anywhere with ⌘K.** Type a surah's name, its number or a verse: `kahf`, `18`, `18:10`.
  Spellings are forgiving, so `baqara 255` finds Al-Baqarah 2:255.
- **Search as you type** in the Arabic (vowel marks ignored), the transliteration or the
  translation, with results grouped by surah.
- **Bookmarks, highlights in six colours, notes and reading plans**, kept in a database on your Mac.
  Nothing is sent anywhere.
- **Light, sepia and dark**, with the text size, line height and width set the way you like.
- **Every surah opens the same way:** its name, meaning, Arabic name, place of revelation and
  number of verses, then the basmala.

<p align="center">
  <img src="docs/screenshots/welcome.png" width="720" alt="The first launch: choose a translation to start with">
</p>

## Keyboard shortcuts

| | |
|---|---|
| ⌘K | Go to a surah or verse |
| Space | Play or pause the recitation |
| ⌘F | Search |
| ⌘[ and ⌘] | Back and forward |
| ← and → | Previous or next surah |
| J and K | Next or previous verse |
| 1 to 6 · 0 | Highlight colour · clear |
| N · B | Note · bookmark |
| C | Compare a verse across translations |
| ⇧⌘C | Copy with reference |
| ⌘1 to ⌘9 | Choose a translation |
| ⇧⌘P | Parallel translations |
| ⌘+ and ⌘− | Larger or smaller text |
| ⇧⌘L | Theme |
| ⌃⌘F | Focus mode |
| ⌘B | Surahs and study sidebar |
| ? | Show every shortcut |

## On the web

The same reader runs at [simplymyquran.com/read](https://simplymyquran.com/read), with a page for
every surah in every translation and a page for every verse in Saheeh International.

<table>
<tr>
<td width="78%"><img src="docs/screenshots/web.png" alt="An-Nas in the web reader, with the recitation bar"></td>
<td><img src="docs/screenshots/web-mobile.png" alt="The web reader on a phone"></td>
</tr>
</table>

## What is in this repository

| Folder | What it is |
|---|---|
| `desktop/` | The Mac app, in Rust with [egui](https://github.com/emilk/egui). |
| `web/` | The website and the web reader, in SvelteKit, on Vercel. See [`web/README.md`](web/README.md). |
| `data/quran.json` | The Arabic, the transliteration and the translations that both read from. |
| `scripts/` | `fetch-quran.mjs` rebuilds `data/quran.json`; `gen-surah-books.py` writes the surah list into the app. |
| `brand/` | The app icon. |
| `docs/screenshots/` | The pictures in this file. |

## Building

The Mac app needs Rust (stable) and Xcode's command line tools.

```sh
cd desktop
cargo run --release -p bible-rs           # run the app
cargo test -p bible-core                  # the core's tests
scripts/bundle-quran.sh                   # dist/Quran.app
scripts/release-quran.sh                  # signed, notarized dist/Quran-<version>.dmg
```

`release-quran.sh` needs a Developer ID Application certificate in your keychain and an App Store
Connect API key in `~/.appstoreconnect`.

The website needs Node 22 or later.

```sh
cd web
npm install
npm run dev                               # http://localhost:5173
npm run build                             # prerenders every surah and verse page
```

The screenshots of the Mac app are rendered offscreen by the app itself:

```sh
cd desktop
cargo build --release --example shot
BIBLE_RS_HOME=/tmp/quran-shot BIBLE_RS_DEMO="jump:18" target/release/examples/shot reader.png 1280x800
```

## Built on bible-rs

The app and the site are a fork of [bible-rs](https://github.com/michaelshimeles/bible) by Micky,
the code behind simplymybible.com, under the MIT licence. Its crates keep their original names
(`bible-core`, `bible-rs`).

## Text, translations and recitation

- **Arabic:** Tanzil Quran Text, Copyright (C) 2007-2021 Tanzil Project, CC BY 3.0
  ([tanzil.net](https://tanzil.net)).
- **Transliteration and English translations:** from [tanzil.net/trans](https://tanzil.net/trans),
  each credited to its translator, for non-commercial use only. Anything built from this repository
  with these texts must stay free of charge.
- **Recitation** is streamed from cdn.islamic.network and is not part of this repository.
- **Fonts** (Amiri Quran, Inter, Literata) are under the SIL Open Font License; see
  [`desktop/LICENSES`](desktop/LICENSES/README.md).

## Sadaqah jariyah

This app is free, made as sadaqah jariyah. If it benefits you, please remember us in your dua.

> رَبَّنَا تَقَبَّلْ مِنَّا إِنَّكَ أَنتَ السَّمِيعُ الْعَلِيمُ
> Our Lord, accept this from us. You are the All-Hearing, the All-Knowing. (2:127)

## Licence

The code is MIT ([`LICENSE`](LICENSE)). The MIT licence covers the code only, not the texts above.
