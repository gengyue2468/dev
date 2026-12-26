<script lang="ts">
	import '#lib/styles/styles.scss';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount, type Snippet } from 'svelte';
	import favicon from '#lib/assets/favicon.ico';
	import AppSidebar from '#lib/components/AppSidebar.svelte';
	import Footer from '#lib/components/Footer.svelte';
	import home from '#lib/data/home.json';
	import { appState } from '#lib/stores/app.svelte.js';

	let { children }: { children: Snippet } = $props();

	let mobileOpen = $state(false);
	let mainEl = $state<HTMLElement | null>(null);

	const isSpotifyCard = $derived.by(() => {
		if (page.url.pathname !== '/spotify/share') return false;
		if (typeof window === 'undefined') return false;
		const params = page.url.searchParams;
		return Boolean(params.get('url') || params.get('trackId') || params.get('id'));
	});

	onMount(() => appState.init());

	afterNavigate(({ from, to }) => {
		mobileOpen = false;
		if (to?.url.hash || (from && from.url.pathname === to?.url.pathname)) return;
		if (mainEl) mainEl.scrollTop = 0;
	});

	function attachMain(node: Element) {
		mainEl = node as HTMLElement;
		return () => {
			mainEl = null;
		};
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && mobileOpen) {
			mobileOpen = false;
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<svelte:head>
	<title>{home.site}</title>
	<link rel="icon" href={favicon} />
</svelte:head>

{#if isSpotifyCard}
	{@render children()}
{:else}
	<div class="l-application">
		<a href="#main-content" class="skip-link">Skip to main content</a>

		<AppSidebar
			open={appState.sidebarOpen}
			{mobileOpen}
			onCloseMobile={() => (mobileOpen = false)}
			onToggleMobile={() => (mobileOpen = !mobileOpen)}
			onToggle={() => appState.toggleSidebarOpen()}
		/>

		<main id="main-content" tabindex="-1" class="l-main" {@attach attachMain}>
			<div class="p-panel">
				<div class="p-panel__content">
					<div class="panel-body">
						{@render children()}
					</div>
				</div>
			</div>
		</main>

		<Footer />
	</div>
{/if}
