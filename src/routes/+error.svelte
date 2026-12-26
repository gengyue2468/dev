<script lang="ts">
	import { page } from '$app/state';
	import ErrorView from '#lib/components/ErrorView.svelte';
	import home from '#lib/data/home.json';

	const status = $derived(page.status);
</script>

<svelte:head>
	<title>{status} / {home.site}</title>
</svelte:head>

<ErrorView
	{status}
	pathname={page.url.pathname}
	message={page.error?.message}
	labels={{ backHome: 'Back to index' }}
/>
