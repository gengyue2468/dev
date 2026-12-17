<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import Footer from '#lib/components/Footer.svelte';
	import home from '#lib/data/home.json';
	import { uiState } from '#lib/stores/ui.svelte.js';
	import Toc from '#lib/ui/toc/Toc.svelte';

	interface Props {
		title?: string;
		description?: string;
		children: Snippet;
	}

	let { title, description, children }: Props = $props();

	let contentEl = $state<HTMLDivElement | null>(null);
	const fullWidth = $derived(uiState.state.fullWidth);
</script>

<svelte:head>
	{#if title}
		<title>{title} / {home.site}</title>
	{/if}
	{#if description}
		<meta name="description" content={description} />
	{/if}
</svelte:head>

<div class="flex flex-1 flex-col">
	{#if title || description}
		<header class="border-b border-line-subtle bg-surface-secondary/50 px-6 py-10 sm:px-10 sm:py-12">
			<div class={fullWidth ? 'w-full' : 'mx-auto w-full max-w-5xl'}>
				{#if title}
					<h1 class="font-num text-3xl leading-tight font-medium tracking-[-0.025em] text-ink sm:text-4xl">
						{title}
					</h1>
				{/if}
				{#if description}
					<p class="mt-2.5 max-w-2xl text-sm leading-relaxed text-ink-secondary">
						{description}
					</p>
				{/if}
			</div>
		</header>
	{/if}

	<div class="flex-1 px-6 py-8 sm:px-10 sm:py-10">
		<div
			class="grid grid-cols-1 gap-12 xl:grid-cols-[minmax(0,1fr)_200px] {fullWidth
				? 'w-full'
				: 'mx-auto w-full max-w-5xl'}"
		>
			<div class="min-w-0">
				<div bind:this={contentEl} class="prose-doc">
					{@render children()}
				</div>

				<div class="mt-12">
					<Footer />
				</div>
			</div>

			<aside class="hidden xl:block">
				<div class="sticky top-16">
					<Toc container={contentEl} key={page.url.pathname} />
				</div>
			</aside>
		</div>
	</div>
</div>
