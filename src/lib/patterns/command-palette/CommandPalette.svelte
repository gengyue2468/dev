<script lang="ts">
	import type { Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import { Dialog as BitsDialog } from 'bits-ui';
	import {
		ArrowTopRight,
		Check,
		Link2,
		MagnifyingGlass,
		MixerHorizontal,
		PanelRight
	} from 'svelte-radix';
	import Kbd from '../../ui/kbd/Kbd.svelte';
	import Tabs from '../../ui/tabs/Tabs.svelte';
	import type { TabItem } from '../../ui/tabs/tabs-motion.js';
	import Tooltip from '../../ui/tooltip/Tooltip.svelte';
	import { CopyState } from '../../utils/clipboard.svelte.js';
	import {
		collapseHeight as collapseY,
		fadeTransition as overlayTransition,
		scaleFadeTransition as panelTransition,
		slideFadeX as previewPaneTransition
	} from '../../utils/motion.js';
	import {
		filterPaletteItems,
		groupPaletteResults,
		type PaletteItem,
		type PaletteSectionDef
	} from './palette.js';

	export interface CommandPaletteLabels {
		title?: string;
		placeholder?: string;
		ariaSearch?: string;
		all?: string;
		hidePreview?: string;
		showPreview?: string;
		hideFilters?: string;
		showFilters?: string;
		scopeSearch?: string;
		noMatchingResults?: string;
		selectPreview?: string;
		pressEnter?: string;
		copyLink?: string;
		copied?: string;
		openInNewTab?: string;
		footerNewTab?: string;
		footerNavigate?: string;
		footerOpen?: string;
		itemCount?: (count: number) => string;
	}

	interface Props {
		open: boolean;
		items: PaletteItem[];
		sections?: PaletteSectionDef[];
		labels?: CommandPaletteLabels;
		preview?: Snippet<[{ item: PaletteItem }]>;
	}

	let { open = $bindable(false), items, sections = [], labels, preview }: Props = $props();

	let query = $state('');
	let selectedIndex = $state(0);
	let showPreview = $state(true);
	let showFilters = $state(true);
	let scopeFilter = $state('all');
	const clipboard = new CopyState();
	const copied = $derived(clipboard.copied);

	let inputEl = $state<HTMLInputElement | null>(null);
	let listEl = $state<HTMLDivElement | null>(null);

	const effectiveSections = $derived<PaletteSectionDef[]>(
		sections.length > 0
			? sections
			: Array.from(new Set(items.map((item) => item.section))).map((id) => ({ id, label: id }))
	);

	const filteredItems = $derived(filterPaletteItems(items, query, scopeFilter));
	const groupedResults = $derived(groupPaletteResults(filteredItems, effectiveSections));
	const flatOrderedItems = $derived(
		groupedResults.flatMap((group) => group.items.map((g) => g.item))
	);
	const activeItem = $derived(flatOrderedItems[selectedIndex] ?? null);

	$effect(() => {
		if (open) {
			query = '';
			selectedIndex = 0;
			scopeFilter = 'all';
			requestAnimationFrame(() => inputEl?.focus());
		}
	});

	$effect(() => {
		void query;
		void scopeFilter;
		selectedIndex = 0;
	});

	$effect(() => {
		const idx = selectedIndex;
		if (!listEl) return;
		const el = listEl.querySelector<HTMLElement>(`[data-palette-idx="${idx}"]`);
		el?.scrollIntoView({ block: 'nearest' });
	});

	function runItem(item: PaletteItem, newTab = false) {
		open = false;
		if (item.href) {
			if (newTab) {
				window.open(item.href, '_blank', 'noopener,noreferrer');
			} else {
				// eslint-disable-next-line svelte/no-navigation-without-resolve
				void goto(item.href);
			}
			return;
		}
		item.action?.();
	}

	function copyActiveLink() {
		if (!activeItem?.href) return;
		void clipboard.copy(new URL(activeItem.href, window.location.origin).href);
	}

	function handleInputKeydown(event: KeyboardEvent) {
		const total = flatOrderedItems.length;
		if (event.key === 'ArrowDown') {
			event.preventDefault();
			if (total > 0) selectedIndex = (selectedIndex + 1) % total;
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			if (total > 0) selectedIndex = (selectedIndex - 1 + total) % total;
		} else if (event.key === 'Enter') {
			event.preventDefault();
			if (activeItem) {
				runItem(activeItem, event.ctrlKey || event.metaKey);
			}
		}
	}

	const scopeTabs = $derived<TabItem[]>([
		{ id: 'all', label: labels?.all ?? 'All' },
		...effectiveSections.map((sec) => ({ id: sec.id, label: sec.label }))
	]);
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -->
<BitsDialog.Root bind:open>
	<BitsDialog.Portal>
		<BitsDialog.Overlay forceMount>
			{#snippet child({ props, open: isOpen })}
				{#if isOpen}
					<div
						{...props}
						in:overlayTransition|global={{ duration: 150 }}
						out:overlayTransition={{ duration: 120 }}
						class="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]"
					></div>
				{/if}
			{/snippet}
		</BitsDialog.Overlay>

		<BitsDialog.Content forceMount>
			{#snippet child({ props, open: isOpen })}
				{#if isOpen}
					<div
						{...props}
						class="fixed top-[6svh] left-1/2 z-50 w-[calc(100vw-1.25rem)] -translate-x-1/2 transition-[max-width] duration-200 ease-out outline-none sm:top-[10svh] sm:w-[calc(100vw-2rem)] {showPreview
							? 'max-w-4xl'
							: 'max-w-2xl'}"
					>
						<div
							in:panelTransition|global={{ duration: 180 }}
							out:panelTransition={{ duration: 130 }}
							class="flex h-[82svh] max-h-[620px] flex-col overflow-hidden rounded-md border border-line bg-surface-elevated text-ink sm:h-[74svh]"
							style="box-shadow: var(--shadow-popover);"
						>
							<BitsDialog.Title class="sr-only">
								{labels?.title ?? 'Command palette'}
							</BitsDialog.Title>

							<div
								class="flex h-11 shrink-0 items-center gap-2.5 border-b border-line-subtle px-3.5"
							>
								<MagnifyingGlass class="size-4 shrink-0 text-ink-muted" />
								<input
									bind:this={inputEl}
									bind:value={query}
									onkeydown={handleInputKeydown}
									type="text"
									placeholder={labels?.placeholder ?? 'Search pages or commands…'}
									aria-label={labels?.ariaSearch ?? 'Search'}
									class="min-w-0 flex-1 bg-transparent text-[13px] text-ink placeholder:text-ink-muted focus:outline-none"
								/>

								<Kbd class="hidden sm:inline-flex">ESC</Kbd>

								<div class="flex shrink-0 items-center gap-1">
									<Tooltip
										text={showPreview
											? (labels?.hidePreview ?? 'Hide preview')
											: (labels?.showPreview ?? 'Show preview')}
										side="bottom"
									>
										{#snippet trigger({ props: tipProps })}
											<button
												{...tipProps}
												type="button"
												onclick={() => (showPreview = !showPreview)}
												aria-label={showPreview
													? (labels?.hidePreview ?? 'Hide preview')
													: (labels?.showPreview ?? 'Show preview')}
												class="hidden size-6 items-center justify-center rounded transition-colors md:flex {showPreview
													? 'bg-accent-soft text-accent'
													: 'text-ink-muted hover:bg-surface-hover hover:text-ink'}"
											>
												<PanelRight class="size-3.5" />
											</button>
										{/snippet}
									</Tooltip>

									{#if effectiveSections.length > 1}
										<Tooltip
											text={showFilters
												? (labels?.hideFilters ?? 'Hide filters')
												: (labels?.showFilters ?? 'Show filters')}
											side="bottom"
										>
											{#snippet trigger({ props: tipProps })}
												<button
													{...tipProps}
													type="button"
													onclick={() => (showFilters = !showFilters)}
													aria-label={showFilters
														? (labels?.hideFilters ?? 'Hide filters')
														: (labels?.showFilters ?? 'Show filters')}
													class="flex size-6 items-center justify-center rounded transition-colors {showFilters
														? 'bg-accent-soft text-accent'
														: 'text-ink-muted hover:bg-surface-hover hover:text-ink'}"
												>
													<MixerHorizontal class="size-3.5" />
												</button>
											{/snippet}
										</Tooltip>
									{/if}
								</div>
							</div>

							{#if showFilters && effectiveSections.length > 1}
								<div
									transition:collapseY
									class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line-subtle px-3 pt-1.5"
								>
									<Tabs
										items={scopeTabs}
										value={scopeFilter}
										onChange={(id: string) => {
											scopeFilter = id;
										}}
										ariaLabel={labels?.scopeSearch ?? 'Filter search scope'}
										bordered={false}
										compact
										surface="elevated"
									/>
									<span class="mb-1.5 font-num text-[11px] text-ink-muted tabular-nums">
										{labels?.itemCount
											? labels.itemCount(flatOrderedItems.length)
											: `${flatOrderedItems.length} items`}
									</span>
								</div>
							{/if}

							<div
								class="grid min-h-0 flex-1 grid-cols-1 {showPreview
									? 'md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]'
									: ''}"
							>
								<div bind:this={listEl} class="sidebar-scroll min-h-0 overflow-y-auto p-2">
									{#if groupedResults.length === 0}
										<p class="py-12 text-center text-xs text-ink-muted">
											{labels?.noMatchingResults ?? 'No matching results'}
										</p>
									{:else}
										{#each groupedResults as group (group.section)}
											<div class="mb-3 last:mb-0">
												<div class="px-2 py-1 text-[11px] font-medium text-ink-muted">
													{group.label}
												</div>
												<div class="space-y-0.5">
													{#each group.items as entry (entry.item.id)}
														{@const active = selectedIndex === entry.flatIndex}
														<button
															data-palette-idx={entry.flatIndex}
															type="button"
															onmouseenter={() => (selectedIndex = entry.flatIndex)}
															onclick={(e) => runItem(entry.item, e.ctrlKey || e.metaKey)}
															class="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-[13px] transition-colors {active
																? 'bg-surface-active text-ink'
																: 'text-ink/85 hover:bg-surface-hover'}"
														>
															<span class="min-w-0 truncate font-medium">
																{entry.item.label}
															</span>
														</button>
													{/each}
												</div>
											</div>
										{/each}
									{/if}
								</div>

								{#if showPreview}
									<div
										in:previewPaneTransition={{ duration: 180 }}
										out:previewPaneTransition={{ duration: 130 }}
										class="hidden min-h-0 overflow-y-auto p-3 pl-1 md:flex md:flex-col"
									>
										<div
											class="sidebar-scroll relative flex flex-1 flex-col overflow-y-auto rounded-md border border-line bg-surface p-3.5"
										>
											{#if activeItem?.href}
												<div class="mb-2 flex items-center justify-end">
													<div
														class="inline-flex items-center overflow-hidden rounded border border-line bg-surface-elevated"
													>
														<Tooltip
															text={copied
																? (labels?.copied ?? 'Copied')
																: (labels?.copyLink ?? 'Copy link')}
															side="bottom"
														>
															{#snippet trigger({ props: tipProps })}
																<button
																	{...tipProps}
																	type="button"
																	onclick={copyActiveLink}
																	aria-label={labels?.copyLink ?? 'Copy link'}
																	class="flex size-6 items-center justify-center text-ink-secondary transition-colors hover:bg-surface-hover hover:text-ink"
																>
																	{#if copied}
																		<Check class="size-3 text-status-ok" />
																	{:else}
																		<Link2 class="size-3" />
																	{/if}
																</button>
															{/snippet}
														</Tooltip>
														<span class="h-3.5 w-px bg-line-subtle" aria-hidden="true"></span>
														<Tooltip text={labels?.openInNewTab ?? 'Open in new tab'} side="bottom">
															{#snippet trigger({ props: tipProps })}
																<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
																<a
																	{...tipProps}
																	href={activeItem.href}
																	target="_blank"
																	rel="noopener noreferrer"
																	aria-label={labels?.openInNewTab ?? 'Open in new tab'}
																	class="flex size-6 items-center justify-center text-ink-secondary transition-colors hover:bg-surface-hover hover:text-ink"
																>
																	<ArrowTopRight class="size-3" />
																</a>
															{/snippet}
														</Tooltip>
													</div>
												</div>
											{/if}

											{#key activeItem?.id}
												<div class="flex min-w-0 flex-1 flex-col">
													{#if !activeItem}
														<div
															class="flex flex-1 items-center justify-center text-xs text-ink-muted"
														>
															{labels?.selectPreview ?? 'Select an item to preview'}
														</div>
													{:else if preview}
														{@render preview({ item: activeItem })}
													{:else}
														<div class="flex flex-1 flex-col justify-center space-y-1.5 px-2">
															<h3 class="text-sm font-semibold text-ink">{activeItem.label}</h3>
															{#if activeItem.description}
																<p class="text-xs text-ink-secondary">{activeItem.description}</p>
															{/if}
															<p class="pt-2 text-[11px] text-ink-muted">
																{labels?.pressEnter ?? 'Press Enter to open'}
															</p>
														</div>
													{/if}
												</div>
											{/key}
										</div>
									</div>
								{/if}
							</div>

							<div
								class="hidden shrink-0 items-center justify-between border-t border-line-subtle px-3.5 py-1.5 text-[11px] text-ink-muted sm:flex"
							>
								<span>{labels?.footerNewTab ?? 'Ctrl+Enter to open in new tab'}</span>
								<span class="inline-flex items-center gap-2">
									<span>{labels?.footerNavigate ?? '↑↓ Navigate'}</span>
									<span class="text-line-strong">/</span>
									<span>{labels?.footerOpen ?? '↵ Open'}</span>
								</span>
							</div>
						</div>
					</div>
				{/if}
			{/snippet}
		</BitsDialog.Content>
	</BitsDialog.Portal>
</BitsDialog.Root>
