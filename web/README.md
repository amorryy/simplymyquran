# simplymyquran.com (SvelteKit)

The site for the Quran Mac app: the landing page, privacy and support (`src/routes/(site)`), the
download, and the Quran reader in the browser at `/read`, with a page per surah in every translation
and a page per verse in Saheeh International. Built on simplymybible.com's site from bible-rs (MIT,
`LICENSE.simplymybible`).

## Build and deploy

- `npm install`, then `npm run build`. The prebuild (`scripts/quran-meta.mjs`, `scripts/redirects.mjs`)
  reads `../data/quran.json`, so it needs the whole repository, not only `web/`.
- Vercel: root directory `web`, with "Include files outside the root directory" on. Check that the
  build log prints `meta.json: 114 surahs, 6236 verses, 30 juz` and that `/read/sahih/al-kahf/10`
  opens on the preview before the domain points at it.
- `npm test` runs the unit tests.

## What lives where

- Version, Macs supported, download file, site origin and support address: `src/lib/config.ts`.
- Download: `/download` 302-redirects to `DOWNLOAD_URL`, the DMG in `static/`. Share `/download`,
  not the file's own address. When releasing a new version, copy the new DMG from
  `../desktop/dist/` (made by `../desktop/scripts/release-quran.sh`), raise `VERSION`, and keep the
  old file or a redirect for links already out there.
- Translations: `scripts/quran-meta.mjs` lists the 16 the site shows (the same as the Mac app);
  `src/lib/read/quran/meta.json` is generated from it.
- Text and licence: Tanzil (tanzil.net), via api.alquran.cloud. Tanzil's text is CC BY 3.0 and must
  be credited with a link to tanzil.net; the translations (tanzil.net/trans) are for non-commercial
  use only, so the site carries no ads, donations or paid features.
- SEO: `src/lib/read/seo/` (titles, JSON-LD, sitemap index under `/sitemap.xml`), `static/robots.txt`.
  Old addresses (`/surah/<name>`, misspellings, `/ayatul-kursi`) redirect into `/read`.
- Share image: `static/og.jpg` (1200×630), rendered from `scripts/og/og.html` with `sh scripts/og.sh`
  (macOS, Google Chrome).
- The demo under the hero is HTML, not a recording: `src/lib/demo/`.
