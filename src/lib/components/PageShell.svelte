<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { Snippet } from 'svelte';
	import Footer from '#lib/components/Footer.svelte';
	import home from '#lib/data/home.json';

	interface Props {
		prose?: boolean;
		children: Snippet;
	}

	interface TocItem {
		id: string;
		text: string;
		level: 2 | 3;
	}

	let { prose = false, children }: Props = $props();

	let articleEl = $state<HTMLElement | null>(null);
	let toc = $state<TocItem[]>([]);
	let activeId = $state('');

	const titleTransitionName = $derived.by(() => {
		const slug = page.url.pathname.replace(/^\/|\/$/g, '').replace(/[^a-zA-Z0-9]+/g, '-');
		return slug ? `title-${slug}` : 'none';
	});

	function slugify(text: string): string {
		return text
			.toLowerCase()
			.trim()
			.replace(/[^\w\u4e00-\u9fff\s-]/g, '')
			.replace(/\s+/g, '-');
	}

	$effect(() => {
		void page.url.pathname;
		const root = articleEl;
		if (!prose || !root) {
			toc = [];
			activeId = '';
			return;
		}

		const nodes = Array.from(root.querySelectorAll<HTMLHeadingElement>('h2, h3'));
		const used = new Map<string, number>();
		const items: TocItem[] = [];

		for (const el of nodes) {
			const text = el.textContent?.trim() ?? '';
			if (!text) continue;
			let id = el.id || slugify(text) || 'section';
			const count = used.get(id) ?? 0;
			used.set(id, count + 1);
			if (count > 0) id = `${id}-${count}`;
			el.id = id;
			items.push({
				id,
				text,
				level: el.tagName === 'H3' ? 3 : 2
			});
		}

		toc = items;
		activeId = items[0]?.id ?? '';

		if (items.length === 0) return;

		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (entry.isIntersecting) {
						activeId = entry.target.id;
					}
				}
			},
			{ rootMargin: '-12% 0px -72% 0px', threshold: 0 }
		);

		for (const el of nodes) observer.observe(el);

		return () => observer.disconnect();
	});
</script>

<div class="flex min-h-svh flex-col bg-surface px-6 pt-16 sm:pt-28">
	<!-- Progressive top fade + blur veil for scrolling content -->
	<div class="top-fade" aria-hidden="true">
		<div class="top-fade-blur top-fade-blur-1"></div>
		<div class="top-fade-blur top-fade-blur-2"></div>
		<div class="top-fade-blur top-fade-blur-3"></div>
		<div class="top-fade-tint"></div>
	</div>

	<main class="relative mx-auto w-full max-w-2xl flex-1 pb-12">
		<div
			class="mb-8 lg:pointer-events-none lg:absolute lg:inset-y-0 lg:-left-44 lg:mb-0"
		>
			<nav aria-label="Home" class="lg:pointer-events-auto lg:sticky lg:top-28">
				<a
					href={resolve('/')}
					style="view-transition-name: site-brand;"
					class="inline-flex items-center text-[15px] text-ink-secondary transition-colors hover:text-ink"
				>
					{home.site}
				</a>
			</nav>
		</div>

		{#if prose}
			<article
				bind:this={articleEl}
				class="mdx-prose"
				style="--page-title-vt: {titleTransitionName};"
			>
				{@render children()}
			</article>

			{#if toc.length > 0}
				<aside
					aria-label="Table of contents"
					class="hidden lg:pointer-events-none lg:absolute lg:inset-y-0 lg:left-[calc(100%+3.5rem)] lg:block lg:w-44"
				>
					<nav class="pointer-events-auto sticky top-28">
						<p class="mb-3 text-xs text-ink-muted/70">On this page</p>
						<ul class="space-y-2 text-[13px] leading-snug">
							{#each toc as item (item.id)}
								<li class={item.level === 3 ? 'pl-3' : ''}>
									<a
										href={`#${item.id}`}
										onclick={() => (activeId = item.id)}
										class="block truncate transition-colors {activeId === item.id
											? 'text-ink'
											: 'text-ink-muted hover:text-ink-secondary'}"
									>
										{item.text}
									</a>
								</li>
							{/each}
						</ul>
					</nav>
				</aside>
			{/if}
		{:else}
			{@render children()}
		{/if}
	</main>

	<Footer />
</div>

<style>
	.top-fade {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		z-index: 40;
		height: 3.5rem;
		pointer-events: none;
	}

	@media (min-width: 640px) {
		.top-fade {
			height: 4.5rem;
		}
	}

	.top-fade-blur {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
	}

	.top-fade-blur-1 {
		height: 100%;
		backdrop-filter: blur(0.5px);
		-webkit-backdrop-filter: blur(0.5px);
		mask-image: linear-gradient(to bottom, #000 0%, #000 45%, transparent 100%);
		-webkit-mask-image: linear-gradient(to bottom, #000 0%, #000 45%, transparent 100%);
	}

	.top-fade-blur-2 {
		height: 65%;
		backdrop-filter: blur(1.5px);
		-webkit-backdrop-filter: blur(1.5px);
		mask-image: linear-gradient(to bottom, #000 0%, #000 40%, transparent 100%);
		-webkit-mask-image: linear-gradient(to bottom, #000 0%, #000 40%, transparent 100%);
	}

	.top-fade-blur-3 {
		height: 38%;
		backdrop-filter: blur(3px);
		-webkit-backdrop-filter: blur(3px);
		mask-image: linear-gradient(to bottom, #000 0%, #000 35%, transparent 100%);
		-webkit-mask-image: linear-gradient(to bottom, #000 0%, #000 35%, transparent 100%);
	}

	.top-fade-tint {
		position: absolute;
		inset: 0;
		background: linear-gradient(
			to bottom,
			#191919 0%,
			rgba(25, 25, 25, 0.72) 35%,
			rgba(25, 25, 25, 0.25) 70%,
			rgba(25, 25, 25, 0) 100%
		);
	}

	.mdx-prose :global(h1) {
		margin: 0 0 2rem;
		width: fit-content;
		font-size: 0.9375rem;
		font-weight: 500;
		letter-spacing: -0.01em;
		color: var(--text-primary);
		view-transition-name: var(--page-title-vt);
	}

	.mdx-prose :global(h2) {
		margin: 2.25rem 0 0.875rem;
		padding-top: 1.5rem;
		border-top: 1px solid var(--border-subtle);
		scroll-margin-top: 2.5rem;
		font-size: 0.875rem;
		font-weight: 500;
		letter-spacing: -0.01em;
		color: var(--text-primary);
	}

	.mdx-prose :global(h3) {
		margin: 1.5rem 0 0.5rem;
		scroll-margin-top: 2.5rem;
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--text-primary);
	}

	.mdx-prose :global(p) {
		margin: 0.625rem 0;
		font-size: 0.9375rem;
		line-height: 1.65;
		color: var(--text-secondary);
	}

	.mdx-prose :global(a) {
		color: var(--text-primary);
		text-decoration: underline;
		text-decoration-color: var(--border-strong);
		text-underline-offset: 4px;
		transition: text-decoration-color 150ms ease;
	}

	.mdx-prose :global(a:hover) {
		text-decoration-color: var(--text-primary);
	}

	.mdx-prose :global(ul),
	.mdx-prose :global(ol) {
		margin: 0.75rem 0;
		padding-left: 1.25rem;
		font-size: 0.9375rem;
		line-height: 1.65;
		color: var(--text-secondary);
	}

	.mdx-prose :global(li + li) {
		margin-top: 0.35rem;
	}

	.mdx-prose :global(code) {
		font-family: var(--font-mono);
		font-size: 0.8125em;
		padding: 0.125rem 0.375rem;
		border: 1px solid var(--border-subtle);
		background-color: var(--bg-secondary);
		color: var(--text-primary);
	}

	.mdx-prose :global(pre) {
		margin: 1rem 0 0;
		padding: 0.875rem 1rem;
		overflow-x: auto;
		border: 1px solid var(--border-subtle);
		background-color: var(--bg-secondary);
		font-family: var(--font-mono);
		font-size: 0.78125rem;
		line-height: 1.75;
		color: var(--text-secondary);
	}

	.mdx-prose :global(pre code) {
		padding: 0;
		border: 0;
		background: transparent;
		font-size: inherit;
		color: inherit;
	}

	.mdx-prose :global(table) {
		width: 100%;
		border-collapse: collapse;
		margin: 0.75rem 0 0;
		font-size: 0.875rem;
	}

	.mdx-prose :global(thead) {
		display: none;
	}

	.mdx-prose :global(tbody tr) {
		border-top: 1px solid var(--border-subtle);
	}

	.mdx-prose :global(tbody tr:first-child) {
		border-top: 0;
	}

	.mdx-prose :global(td) {
		padding: 0.75rem 0;
		vertical-align: baseline;
		color: var(--text-secondary);
		line-height: 1.6;
	}

	.mdx-prose :global(td:first-child) {
		width: 9.5rem;
		padding-right: 1rem;
		white-space: nowrap;
	}
</style>
