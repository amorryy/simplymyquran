<script lang="ts">
	import { resolve } from '$app/paths';
	import { NAME, SITE_NAME, SITE_URL, SUPPORT_EMAIL } from '#lib/config.js';
	import Doc from '#lib/Doc.svelte';

	const title = `Privacy policy | ${SITE_NAME}`;
	const description = `How the ${NAME} app for the Mac and this website handle your data. Bookmarks, highlights and notes stay on your Mac or in your browser.`;
	const url = `${SITE_URL}/privacy`;
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={url} />
</svelte:head>

<Doc heading="Privacy policy" meta="Updated 2 December 2026. Covers {NAME} for the Mac and this website.">
	<p class="lede">
		The {NAME} app has no account. Your bookmarks, highlights and notes stay on your Mac, and in the
		web reader they stay in your browser.
	</p>

	<h2>What stays on your Mac</h2>
	<p>
		The app saves your bookmarks, highlights, notes and reading plans in one file, study.sqlite, in the
		SimplyMyQuran folder inside your Library's Application Support folder. Time Machine and other backups of
		your Mac include it.
	</p>

	<h2>When the app uses the internet</h2>
	<p>
		Only for recitation. When you play a verse, the app downloads that verse's audio from
		cdn.islamic.network, run by Islamic Network. The request names the reciter and the verse, and the
		server sees your IP address, as with any download. The Arabic, the transliteration and the
		translations are inside the app.
	</p>

	<h2>This website</h2>
	<p>
		This site sets no cookies and serves its own fonts. It counts page views with Vercel Web
		Analytics. For each view, Vercel records the page, the site that linked to it, your country,
		region and city, and your browser, operating system and device type. Vercel tells visits apart
		with a hash of the request, which it discards after 24 hours, and doesn't link the views to you or
		your IP address. Like any web host, Vercel also keeps short-lived request logs, which include
		your IP address, to run and protect the site. The site remembers whether you chose the light or
		dark look in your browser's local storage.
	</p>
	<p>
		The web reader keeps your bookmarks, highlights, notes, reading plans and settings in your
		browser's local storage. They leave it only when you export or share them. The texts come from
		this site. Recitation in the web reader streams from cdn.islamic.network, as in the app.
	</p>

	<h2>Changes and questions</h2>
	<p>
		Simply My Quran and the Quran app are run by Solva Digital. Changes to this policy are published on
		this page with a new date. Questions go to <a href="mailto:{SUPPORT_EMAIL}">{SUPPORT_EMAIL}</a>.
	</p>
</Doc>
