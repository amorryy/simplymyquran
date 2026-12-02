/// <reference types="vitest/config" />
import vercel from '@sveltejs/adapter-vercel';
import type { Adapter } from '@sveltejs/kit';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, searchForWorkspaceRoot } from 'vite';
import { compactRoutes } from './scripts/vercel-routes.js';

const base = vercel();
const adapter: Adapter = {
	...base,
	async adapt(builder) {
		await base.adapt(builder);
		compactRoutes('.vercel/output/config.json');
	}
};

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter,
			// The reader registers it (for /read only), so the landing page never downloads the reader.
			serviceWorker: { register: false }
		})
	],
	test: { include: ['src/**/*.test.ts'] },
	// Tests mount components in Node (in a happy-dom document), so they take Svelte's browser build.
	resolve: process.env.VITEST ? { conditions: ['browser'] } : undefined,
	// The reader's text comes from ../data/quran.json.
	server: { fs: { allow: [searchForWorkspaceRoot(process.cwd()), '../data'] } }
});
