/**
 * One place for the names, the site's origin and the download target. The page's buttons point
 * at /download, which 302-redirects to DOWNLOAD_URL, so the target can change here alone.
 */

/** The Mac app's version (desktop/Cargo.toml) and the Macs it runs on. */
export const VERSION = '0.2.0';
export const ARCH = 'Apple silicon';

/** desktop/scripts/bundle-quran.sh: LSMinimumSystemVersion 11.0. */
export const MIN_MACOS = '11';

/** The Mac app's name, in headings and links that name it. */
export const NAME = 'Quran';

/** The website's name. Every title ends with it; it is og:site_name and the WebSite in the JSON-LD. */
export const SITE_NAME = 'Simply My Quran';

/** The public repository; links to it are left out while this is empty. */
export const REPO_URL = 'https://github.com/amorryy/simplymyquran';

/** Where every Download button points. */
export const DOWNLOAD_URL = `/Quran-${VERSION}.dmg`;

/** Canonical origin, no trailing slash. Every absolute URL in the metadata is built from it. */
export const SITE_URL = 'https://simplymyquran.com';

/** Where support questions go. */
export const SUPPORT_EMAIL = 'info@solvadigital.se';
