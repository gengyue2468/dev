<script lang="ts">
	import { ArrowTopRight, ChevronRight } from 'svelte-radix';
	import Footer from '#lib/components/Footer.svelte';
	import home from '#lib/data/home.json';
	import { isExternalHref } from '#lib/nav.js';
	import { uiState } from '#lib/stores/ui.svelte.js';
	import Badge from '#lib/ui/badge/Badge.svelte';
	import Table from '#lib/ui/table/Table.svelte';
	import TableBody from '#lib/ui/table/TableBody.svelte';
	import TableCell from '#lib/ui/table/TableCell.svelte';
	import TableHead from '#lib/ui/table/TableHead.svelte';
	import TableHeader from '#lib/ui/table/TableHeader.svelte';
	import TableRow from '#lib/ui/table/TableRow.svelte';

	const fullWidth = $derived(uiState.state.fullWidth);

	const allTools = home.groups.flatMap((group) =>
		group.items.map((item) => ({
			...item,
			category: group.category,
			external: isExternalHref(item.href)
		}))
	);

	const elsewhereItems = home.elsewhere.groups.flatMap((group) =>
		group.items.map((item) => ({
			...item,
			category: group.category
		}))
	);
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -->
<div class="flex flex-1 flex-col">
	<header class="border-b border-line-subtle bg-surface-secondary/50 px-6 py-10 sm:px-10 sm:py-14">
		<div class={fullWidth ? 'w-full' : 'mx-auto w-full max-w-5xl'}>
			<h1 class="font-num text-4xl leading-none font-medium tracking-[-0.03em] text-ink sm:text-5xl">
				{home.site}
			</h1>
			<p class="mt-3 max-w-xl text-sm leading-relaxed text-ink-secondary">
				{home.intro.prefix}<a
					href={home.intro.author.href}
					target="_blank"
					rel="noopener noreferrer"
					class="text-ink underline decoration-line-strong underline-offset-3 transition-colors hover:decoration-ink"
				>{home.intro.author.name}</a>{home.intro.suffix}
			</p>
		</div>
	</header>

	<div class="flex-1 px-6 py-8 sm:px-10 sm:py-10">
		<div class="space-y-10 {fullWidth ? 'w-full' : 'mx-auto w-full max-w-5xl'}">
			<section class="space-y-3">
				<h2 class="text-xs font-medium text-ink-muted">Projects</h2>
				<Table>
					<TableHeader>
						<TableRow header>
							<TableHead>Name</TableHead>
							<TableHead>Category</TableHead>
							<TableHead>Type</TableHead>
							<TableHead align="right">Route</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{#each allTools as item (item.href)}
							<TableRow>
								<TableCell class="font-medium">
									<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
									<a
										href={item.href}
										target={item.external ? '_blank' : undefined}
										rel={item.external ? 'noopener noreferrer' : undefined}
										class="inline-flex items-center gap-1.5 text-ink hover:underline"
									>
										<span>{item.name}</span>
										{#if item.external}
											<ArrowTopRight class="size-3 text-ink-muted" />
										{:else}
											<ChevronRight class="size-3 text-ink-muted" />
										{/if}
									</a>
								</TableCell>
								<TableCell muted>{item.category}</TableCell>
								<TableCell>
									<Badge>{item.note}</Badge>
								</TableCell>
								<TableCell align="right" muted class="font-mono text-[11px]">
									{item.external ? new URL(item.href).host : item.href}
								</TableCell>
							</TableRow>
						{/each}
					</TableBody>
				</Table>
			</section>

			{#if elsewhereItems.length > 0}
				<section class="space-y-3">
					<h2 class="text-xs font-medium text-ink-muted">{home.elsewhere.title}</h2>
					<div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
						{#each elsewhereItems as item (item.href)}
							<a
								href={item.href}
								target="_blank"
								rel="noopener noreferrer"
								class="group flex items-center justify-between gap-2 rounded-md border border-line-subtle bg-surface-secondary/50 px-3.5 py-2.5 transition-colors hover:border-line hover:bg-surface-hover"
							>
								<div class="min-w-0">
									<div class="truncate text-[13px] font-medium text-ink">{item.name}</div>
									<div class="truncate text-[11px] text-ink-muted">{item.note}</div>
								</div>
								<ArrowTopRight
									class="size-3.5 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink"
								/>
							</a>
						{/each}
					</div>
				</section>
			{/if}

			<Footer />
		</div>
	</div>
</div>
