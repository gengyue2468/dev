<script lang="ts">
	import '@fontsource-variable/bricolage-grotesque';
	import '@fontsource/fragment-mono/400.css';
	import '@fontsource/fragment-mono/400-italic.css';
	import './layout.css';
	import { onNavigate } from '$app/navigation';
	import favicon from '#lib/assets/favicon.ico';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	onNavigate((navigation) => {
		if (!document.startViewTransition) return;

		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});
</script>

<svelte:head>
	<title>dev.gy.run</title>
	<link rel="icon" href={favicon} />
</svelte:head>

<div class="flex min-h-svh flex-col bg-surface text-ink">
	{@render children()}
</div>
