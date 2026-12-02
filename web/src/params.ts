import { defineParams } from '@sveltejs/kit/params';

// Node loads this file on its own while building, so it can't import from #lib.
export const params = defineParams({
	/** Shaped like a surah in the reader's URLs ("al-kahf", "ta-ha"); the route checks it's one. */
	book: (param) => (/^(?:[1-3]-)?[a-z]+(?:-[a-z]+)*$/.test(param) ? param : undefined),
	/** A chapter or verse number. */
	/** The old site's Ayat al-Kursi page and its spellings (scripts/redirects.mjs). */
	kursi: (param) =>
		['ayatul-kursi', 'ayat-al-kursi', 'ayat-ul-kursi', 'ayatulkursi', 'ayat-kursi', 'ayatul-kursi-2-255'].includes(param) ? param : undefined,
	number: (param) => (/^[1-9]\d*$/.test(param) ? param : undefined)
});
