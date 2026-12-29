<script lang="ts">
	import '#lib/styles/styles.scss';
	import { page } from '$app/state';
	import { onMount, type Snippet } from 'svelte';
	import favicon from '#lib/assets/favicon.ico';
	import Footer from '#lib/components/Footer.svelte';
	import SiteHeader from '#lib/components/SiteHeader.svelte';
	import home from '#lib/data/home.json';
	import { appState } from '#lib/stores/app.svelte.js';

	let { children }: { children: Snippet } = $props();

	const isSpotifyCard = $derived.by(() => {
		if (page.url.pathname !== '/spotify/share') return false;
		if (typeof window === 'undefined') return false;
		const params = page.url.searchParams;
		return Boolean(params.get('url') || params.get('trackId') || params.get('id'));
	});

	onMount(() => appState.init());
</script>

<svelte:head>
	<title>{home.site}</title>
	<link rel="icon" href={favicon} />
</svelte:head>

{#if isSpotifyCard}
	{@render children()}
{:else}
	<div class="app">
		<a href="#main-content" class="skip-link">Skip to main content</a>

		<SiteHeader />

		<main id="main-content" tabindex="-1">
			{@render children()}
		</main>

		<Footer />
	</div>
{/if}
