<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import home from '#lib/data/home.json';

	interface Props {
		title?: string;
		description?: string;
		children: Snippet;
	}

	interface TocItem {
		id: string;
		text: string;
		level: 2 | 3;
	}

	let { title, description, children }: Props = $props();

	let contentEl = $state<HTMLElement | null>(null);
	let headings = $state<TocItem[]>([]);

	$effect(() => {
		// Re-scan when navigating between docs that reuse this layout.
		void page.url.pathname;

		const root = contentEl;
		if (!root) return;

		const seen = new Map<string, number>();
		const items: TocItem[] = [];

		for (const el of root.querySelectorAll<HTMLElement>('h2, h3')) {
			const text = el.textContent?.trim() ?? '';
			if (!text) continue;

			const base =
				text
					.toLowerCase()
					.replace(/[^a-z0-9]+/g, '-')
					.replace(/^-+|-+$/g, '') || 'section';
			const count = (seen.get(base) ?? 0) + 1;
			seen.set(base, count);

			const id = el.id || (count === 1 ? base : `${base}-${count}`);
			el.id = id;
			items.push({ id, text, level: el.tagName === 'H3' ? 3 : 2 });
		}

		headings = items;
	});
</script>

<svelte:head>
	{#if title}
		<title>{title} / {home.site}</title>
	{/if}
	{#if description}
		<meta name="description" content={description} />
	{/if}
</svelte:head>

<div class="dashboard dev-doc">
	<div class="dashboard-columns">
		<div class="dashboard-column">
			<article class="dashboard-card">
				{#if title}
					<header class="doc-header">
						<h1>{title}</h1>
					</header>
				{/if}

				<div class="prose-doc" bind:this={contentEl}>
					{@render children()}
				</div>
			</article>
		</div>

		<div class="dashboard-column">
			<nav class="dashboard-card doc-toc" aria-label="Table of contents">
				<h2 class="dashboard-card__title">Contents</h2>
				<ul class="doc-toc__list">
					{#each headings as heading (heading.id)}
						<li class={{ 'doc-toc__item--nested': heading.level === 3 }}>
							<a href={`#${heading.id}`}>{heading.text}</a>
						</li>
					{/each}
				</ul>
			</nav>
		</div>
	</div>
</div>
