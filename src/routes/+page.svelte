<script lang="ts">
	import PageShell from '#lib/components/PageShell.svelte';
	import home from '#lib/data/home.json';

	interface ListItem {
		name: string;
		note: string;
		href: string;
	}

	interface ListGroup {
		category: string;
		items: ListItem[];
	}

	function isExternal(href: string): boolean {
		return /^https?:\/\//.test(href);
	}

	function titleTransitionName(href: string): string | undefined {
		if (isExternal(href)) return undefined;
		const slug = href.replace(/^\/|\/$/g, '').replace(/[^a-zA-Z0-9]+/g, '-');
		return slug ? `title-${slug}` : undefined;
	}
</script>

{#snippet groupedList(groups: ListGroup[])}
	<!-- eslint-disable svelte/no-navigation-without-resolve -->
	<div class="group/list border-t border-line-subtle">
		{#each groups as group, groupIdx (group.category)}
			<section
				aria-label={group.category}
				class="grid grid-cols-1 sm:grid-cols-[120px_1fr] {groupIdx > 0
					? 'border-t border-line-subtle'
					: ''}"
			>
				<h2
					class="pt-3.5 pb-1 text-[13px] font-normal text-ink-muted transition-opacity duration-150 group-hover/list:opacity-45 sm:py-3.5"
				>
					{group.category}
				</h2>

				<ul class="divide-y divide-line-subtle">
					{#each group.items as item (item.name)}
						{@const external = isExternal(item.href)}
						{@const vtName = titleTransitionName(item.href)}
						<li
							class="transition-opacity duration-150 group-hover/list:opacity-40 hover:opacity-100!"
						>
							<a
								href={item.href}
								target={external ? '_blank' : undefined}
								rel={external ? 'noopener noreferrer' : undefined}
								class="flex items-baseline justify-between gap-4 py-3.5"
							>
								<span
									class="inline-block truncate text-[14px] text-ink"
									style={vtName ? `view-transition-name: ${vtName};` : undefined}
								>
									{item.name}
								</span>
								<span class="shrink-0 text-[13px] text-ink-muted">
									{item.note}
								</span>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	</div>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{/snippet}

<PageShell>
	<header class="mb-8">
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<h1 class="text-[15px] leading-relaxed font-normal tracking-[-0.01em] text-ink">
			{home.intro.prefix}<a
				href={home.intro.author.href}
				target="_blank"
				rel="noopener noreferrer"
				class="underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink"
			>{home.intro.author.name}</a>{home.intro.suffix}
		</h1>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	</header>

	{@render groupedList(home.groups)}

	{#if home.elsewhere.groups.length > 0}
		<section aria-label={home.elsewhere.title} class="mt-16">
			<h2 class="mb-4 text-[13px] font-normal text-ink-muted">
				{home.elsewhere.title}
			</h2>

			{@render groupedList(home.elsewhere.groups)}
		</section>
	{/if}
</PageShell>
