import { version } from '$app/env';
import { assets, immutable } from '$app/manifest';
import { self } from '$app/service-worker';

/**
 * The reader works offline. Its scripts and fonts are cached when the worker installs (from the
 * reader only, see Shell.svelte), with the Arabic text; translations and reader pages the first
 * time they load. Each deploy starts a fresh cache, since a page refers to its own build's
 * scripts. The recitation streams from cdn.islamic.network and isn't kept.
 */
const CACHE = `read-${version}`;
const PRECACHE = [
	...immutable.map((f) => `/${f.path}`),
	...assets.filter((f) => f.path.startsWith('fonts/read/') && f.path.endsWith('.woff2')).map((f) => `/${f.path}`),
	'/favicon.png',
	'/logo.png',
	'/quran/arabic.json',
	'/read'
];
const precached = new Set(PRECACHE);

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll(PRECACHE))
			.then(() => self.skipWaiting())
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
			.then(() => self.clients.claim())
	);
});

// The translations a page loaded before this worker controlled it.
self.addEventListener('message', (event) => {
	const urls: unknown = event.data?.cache;
	if (!Array.isArray(urls)) return;
	const wanted = urls.filter((u): u is string => typeof u === 'string' && u.startsWith('/quran/'));
	event.waitUntil(
		caches.open(CACHE).then(async (cache) => {
			for (const url of wanted) if (!(await cache.match(url))) await cache.add(url).catch(() => {});
		})
	);
});

self.addEventListener('fetch', (event) => {
	const request = event.request;
	const url = new URL(request.url);
	if (request.method !== 'GET' || url.origin !== self.location.origin) return;
	const path = url.pathname;
	if (
		path.startsWith('/quran/') ||
		(precached.has(path) && path !== '/read')
	) {
		event.respondWith(cacheFirst(request));
	} else if (path === '/read' || path.startsWith('/read/')) {
		event.respondWith(networkFirst(request));
	}
});

async function cacheFirst(request: Request): Promise<Response> {
	const cache = await caches.open(CACHE);
	const hit = await cache.match(request);
	if (hit) return hit;
	const response = await fetch(request);
	if (response.ok) void cache.put(request, response.clone());
	return response;
}

/** Pages come from the network when it answers; offline, a page read before, or the reader. */
async function networkFirst(request: Request): Promise<Response> {
	const cache = await caches.open(CACHE);
	try {
		const response = await fetch(request);
		if (response.ok) void cache.put(request, response.clone());
		return response;
	} catch (e) {
		const hit = (await cache.match(request)) ?? (request.mode === 'navigate' ? await cache.match('/read') : undefined);
		if (hit) return hit;
		throw e;
	}
}
