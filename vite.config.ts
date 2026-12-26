import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { mdsvex } from 'mdsvex';
import { defineConfig } from 'vite';

const apiProxy = {
	'/api/chifan': {
		target: 'https://chifan.huster.fun',
		changeOrigin: true,
		rewrite: (path: string) => path.replace(/^\/api\/chifan/, '')
	},
	'/api': {
		target: 'https://api.gy.run',
		changeOrigin: true,
		rewrite: (path: string) => path.replace(/^\/api/, '')
	}
};

export default defineConfig({
	define: {
		__BUILD_TIME__: JSON.stringify(new Date().toISOString())
	},
	css: {
		preprocessorOptions: {
			scss: {
				silenceDeprecations: [
					'import',
					'global-builtin',
					'mixed-decls',
					'color-functions',
					'legacy-js-api',
					'if-function'
				]
			}
		}
	},
	server: {
		proxy: apiProxy
	},
	preview: {
		proxy: apiProxy
	},
	plugins: [
		mdsvex({
			extensions: ['.svx', '.mdx', '.md'],
			templates: {
				default: '#lib/templates/DocLayout.svelte'
			}
		}),
		sveltekit({
			extensions: ['.svelte', '.svx', '.mdx', '.md'],
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// adapter-auto only supports some environments, see https://svelte.dev/docs/kit/adapters for a list.
			// If your environment is not supported, or you settled on a specific environment, switch out the adapter.
			// See https://svelte.dev/docs/kit/adapters for more information about adapters.
			prerender: {
				handleHttpError: 'warn'
			},

			adapter: adapter({
				fallback: 'index.html'
			})
		})
	]
});
