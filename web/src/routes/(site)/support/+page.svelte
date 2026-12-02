<script lang="ts">
	import { resolve } from '$app/paths';
	import { NAME, SITE_NAME, SITE_URL, SUPPORT_EMAIL } from '#lib/config.js';
	import Doc from '#lib/Doc.svelte';
	import { TRANSLATIONS } from '#lib/read/quran/grid.js';

	const title = `Support | ${SITE_NAME}`;
	const description = `Help with ${NAME} for the Mac and the web reader, and how to report a problem.`;
	const url = `${SITE_URL}/support`;
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={url} />
</svelte:head>

<Doc heading="Support" meta="{NAME} for the Mac and the web reader">
	<p class="lede">
		Found a problem or have a question? Write to <a href="mailto:{SUPPORT_EMAIL}">{SUPPORT_EMAIL}</a>.
		Include your Mac's macOS version and the app's version, which is under {NAME}, then About {NAME}.
	</p>

	<h2>Jump to a surah or verse</h2>
	<p>Press ⌘K and type a surah or a verse, such as 18:10, then press Return.</p>

	<h2>Recitation</h2>
	<p>
		Right-click a verse and choose Play from Here, or press Space to play and pause. The bar at the
		bottom of the window chooses the reciter and moves a verse back or forward.
	</p>

	<h2>Make the text bigger or smaller</h2>
	<p>Press ⌘+ or ⌘−, or use Larger Text and Smaller Text in the View menu.</p>

	<h2>Translations and themes</h2>
	<p>
		The app has {TRANSLATIONS.length} English translations, shown under the Arabic and its
		transliteration. The Theme menu switches between light, sepia and dark.
	</p>

	<h2>Privacy</h2>
	<p>
		Bookmarks, highlights and notes stay on your Mac, or in your browser in the web reader. The
		<a href={resolve('/(site)/privacy')}>privacy policy</a> has the details.
	</p>
</Doc>
