<script lang="ts">
	import '@fontsource-variable/bricolage-grotesque';
	import '@fontsource/barlow/400.css';
	import '@fontsource/barlow/500.css';
	import '@fontsource/barlow/600.css';
	import '@fontsource/fragment-mono/400.css';
	import '@fontsource/fragment-mono/400-italic.css';
	import './layout.css';
	import { goto, onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import favicon from '#lib/assets/favicon.ico';
	import home from '#lib/data/home.json';
	import {
		PALETTE_SECTIONS,
		SIDEBAR_NAV_ITEMS,
		SIDEBAR_SECTIONS,
		buildBreadcrumbRoot,
		buildBreadcrumbs,
		buildPaletteItems
	} from '#lib/nav.js';
	import AppShell from '#lib/patterns/app-shell/AppShell.svelte';
	import { theme } from '#lib/stores/theme.svelte.js';
	import { uiStore } from '#lib/stores/ui.svelte.js';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	let activeNav = $state('all');

	const isSpotifyCard = $derived.by(() => {
		if (page.url.pathname !== '/spotify/share') return false;
		if (typeof window === 'undefined') return false;
		const params = page.url.searchParams;
		return Boolean(params.get('url') || params.get('trackId') || params.get('id'));
	});

	const activeItemId = $derived(page.url.pathname);
	const breadcrumbRoot = $derived(
		buildBreadcrumbRoot(page.url.pathname, favicon, () => {
			activeNav = 'all';
		})
	);
	const breadcrumbs = $derived(buildBreadcrumbs(page.url.pathname));
	const paletteItems = $derived(
		buildPaletteItems({
			isDark: theme.isDark,
			toggleTheme: () => theme.toggle(),
			toggleFullWidth: () => uiStore.getState().toggleFullWidth()
		})
	);

	function handleSelectNav(navId: string) {
		activeNav = navId;
		const target = SIDEBAR_NAV_ITEMS.find((item) => item.id === navId);
		if (target?.href && page.url.pathname !== target.href) {
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(target.href);
		}
	}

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
	<title>{home.site}</title>
	<link rel="icon" href={favicon} />
</svelte:head>

{#if isSpotifyCard}
	{@render children()}
{:else}
	<AppShell
		siteTitle={home.site}
		{breadcrumbRoot}
		{breadcrumbs}
		navItems={SIDEBAR_NAV_ITEMS}
		sections={SIDEBAR_SECTIONS}
		{activeNav}
		{activeItemId}
		homeNavId="all"
		{paletteItems}
		paletteSections={PALETTE_SECTIONS}
		flush
		onSelectNav={handleSelectNav}
	>
		{@render children()}
	</AppShell>
{/if}
