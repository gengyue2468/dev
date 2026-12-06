<script lang="ts">
	import { page } from '$app/state';
	import PageShell from '#lib/components/PageShell.svelte';
	import home from '#lib/data/home.json';

	const status = $derived(page.status);
	const heading = $derived(
		status === 404
			? '404—Not found'
			: `${status}—${page.error?.message || 'Error'}`
	);
</script>

<svelte:head>
	<title>{status} — {home.site}</title>
</svelte:head>

<PageShell prose>
	<h1>{heading}</h1>

	{#if status === 404}
		<p>
			This route does not exist yet, or it was moved somewhere quieter.<br />
			You can head back to the index on the left.
		</p>
	{:else if page.error?.message}
		<p>Something interrupted this request. Try reloading, or return to the index.</p>
	{/if}
</PageShell>
