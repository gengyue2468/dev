<script lang="ts">
	import type { Snippet } from 'svelte';
	import PageShell from '#lib/components/PageShell.svelte';
	import home from '#lib/data/home.json';

	interface Props {
		title?: string;
		description?: string;
		children: Snippet;
	}

	let { title, description, children }: Props = $props();
</script>

<svelte:head>
	{#if title}
		<title>{title} — {home.site}</title>
	{/if}
	{#if description}
		<meta name="description" content={description} />
	{/if}
</svelte:head>

<PageShell prose>
	{@render children()}
</PageShell>
