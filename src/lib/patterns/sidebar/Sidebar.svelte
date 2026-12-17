<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { DropdownMenu } from 'bits-ui';
	import { Skeleton } from 'skullet/svelte';
	import {
		ArrowTopRight,
		ChevronDown,
		ChevronLeft,
		ChevronRight,
		DotsHorizontal,
		Link2,
		PanelLeft,
		Reload
	} from 'svelte-radix';
	import { uiState, uiStore } from '../../stores/ui.svelte.js';
	import Icon from '../../ui/icon/Icon.svelte';
	import Kbd from '../../ui/kbd/Kbd.svelte';
	import Tooltip from '../../ui/tooltip/Tooltip.svelte';
	import { CopyState } from '../../utils/clipboard.svelte.js';
	import { SIDEBAR_WIDTH, collapseHeight, slideFadeX } from '../../utils/motion.js';
	import { createNavMotionAction } from './sidebar-motion.js';
	import type { SidebarItem, SidebarNavItem, SidebarSection } from './sidebar.js';

	export interface SidebarLabels {
		navigation?: string;
		closeSidebar?: string;
		searchPlaceholder?: string;
		openQuickSearch?: string;
		primarySections?: string;
		scrollLeft?: string;
		scrollRight?: string;
		openInSidePeek?: string;
		openInNewTab?: string;
		copyLink?: string;
		noMatchingItems?: string;
		retry?: string;
		loadingSidebar?: string;
		loadingItems?: string;
		moreActions?: (label: string) => string;
	}

	interface Props {
		open: boolean;
		peeking?: boolean;
		mobile?: boolean;
		navItems?: SidebarNavItem[];
		sections: SidebarSection[];
		sampleSections?: SidebarSection[];
		loading?: boolean;
		error?: string | null;
		activeNav?: string;
		activeItemId?: string | null;
		homeNavId?: string;
		onToggle: () => void;
		onSelectNav?: (navId: string) => void;
		onNavigate?: () => void;
		onOpenSearch?: () => void;
		onPeekEnter?: () => void;
		onPeekLeave?: () => void;
		onPeekItem?: (item: SidebarItem) => void;
		onRetry?: () => void;
		labels?: SidebarLabels;
		navExtra?: Snippet;
	}

	let {
		open,
		peeking = false,
		mobile = false,
		navItems = [],
		sections,
		sampleSections = [],
		loading = false,
		error = null,
		activeNav = 'home',
		activeItemId = null,
		homeNavId = 'home',
		onToggle,
		onSelectNav,
		onNavigate,
		onOpenSearch,
		onPeekEnter,
		onPeekLeave,
		onPeekItem,
		onRetry,
		labels,
		navExtra
	}: Props = $props();

	let navScrollEl = $state<HTMLDivElement | null>(null);
	let canScrollNavLeft = $state(false);
	let canScrollNavRight = $state(false);
	let openMenuId = $state<string | null>(null);
	let hydrated = $state(false);
	const clipboard = new CopyState();

	const collapsedGroups = $derived(uiState.state.collapsedGroups);
	const isInitialLoading = $derived(loading && sections.length === 0);

	const effectiveActiveNav = $derived(
		navItems.some((item) => item.id === activeNav) ? activeNav : (navItems[0]?.id ?? homeNavId)
	);
	const navItemsKey = $derived(navItems.map((item) => item.id).join('|'));
	const isFloating = $derived(!mobile && !open);
	const isVisible = $derived(open || (!mobile && peeking));
	const isDockedSpacer = $derived(open && !mobile);

	const visibleSections = $derived(
		navItems.length === 0 || effectiveActiveNav === homeNavId
			? sections
			: sections.filter((s) => !s.navId || s.navId === effectiveActiveNav)
	);

	function updateNavScrollButtons() {
		const el = navScrollEl;
		if (!el) {
			canScrollNavLeft = false;
			canScrollNavRight = false;
			return;
		}
		canScrollNavLeft = el.scrollLeft > 2;
		canScrollNavRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
	}

	function scrollNav(direction: -1 | 1) {
		const el = navScrollEl;
		if (!el) return;
		const step = Math.max(100, Math.round(el.clientWidth * 0.6));
		el.scrollBy({ left: direction * step, behavior: 'smooth' });
	}

	function toggleGroup(groupId: string) {
		uiStore.getState().toggleGroupCollapsed(groupId);
	}

	function dropdownTransition(node: Element, params: { duration?: number } = {}) {
		return slideFadeX(node, { duration: params.duration ?? 140, x: -4, scale: 0.96 });
	}

	async function copyLink(href: string) {
		await clipboard.copy(new URL(href, window.location.origin).href);
	}

	$effect(() => {
		void navScrollEl;
		void navItemsKey;
		void effectiveActiveNav;
		const id = requestAnimationFrame(() => updateNavScrollButtons());
		return () => cancelAnimationFrame(id);
	});

	onMount(() => {
		hydrated = true;
	});

	const navMotion = createNavMotionAction(
		() => navScrollEl,
		() => updateNavScrollButtons()
	);

	function handleWindowKeydown(event: KeyboardEvent) {
		if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
			event.preventDefault();
			onOpenSearch?.();
		}
	}
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -->
<svelte:window onkeydown={handleWindowKeydown} />

{#snippet sidebarItemRow(item: SidebarItem, nested = false)}
	{@const isSelected = activeItemId === item.id}
	{@const menuId = `${item.navId ?? 'item'}:${item.id}`}
	{@const menuOpen = openMenuId === menuId}
	{@const moreLabel = labels?.moreActions ? labels.moreActions(item.label) : `More actions for ${item.label}`}
	<li class="group/item relative flex items-center">
		{#if isSelected}
			<span
				aria-hidden="true"
				class="pointer-events-none absolute top-1.5 bottom-1.5 left-0.5 w-0.5 rounded-full bg-accent"
			></span>
		{/if}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
		<a
			href={item.href}
			onclick={() => onNavigate?.()}
			aria-current={isSelected ? 'page' : undefined}
			class="flex min-w-0 flex-1 items-center rounded py-1 pr-7 text-left text-[13px] transition-colors active:scale-[0.99] {nested
				? 'pl-5'
				: 'pl-2.5'} {isSelected
				? 'bg-surface-active font-medium text-ink'
				: 'text-ink/85 hover:bg-surface-hover hover:text-ink'}"
		>
			<span class="truncate">{item.label}</span>
		</a>

		<DropdownMenu.Root
			open={menuOpen}
			onOpenChange={(next) => {
				openMenuId = next ? menuId : openMenuId === menuId ? null : openMenuId;
			}}
		>
			<Tooltip text={moreLabel} side="right" disabled={menuOpen}>
				{#snippet trigger({ props: tipProps })}
					<DropdownMenu.Trigger
						{...tipProps}
						type="button"
						aria-label={moreLabel}
						class="absolute right-1 flex size-5 items-center justify-center rounded text-ink-muted transition-opacity hover:bg-surface-active hover:text-ink {menuOpen ||
						mobile
							? 'opacity-100'
							: 'opacity-0 group-hover/item:opacity-100 focus-visible:opacity-100'}"
					>
						<DotsHorizontal class="size-3.5" />
					</DropdownMenu.Trigger>
				{/snippet}
			</Tooltip>

			<DropdownMenu.Portal>
				<DropdownMenu.Content forceMount side="right" align="start" sideOffset={8}>
					{#snippet child({ wrapperProps, props, open: isOpen })}
						{#if isOpen}
							<div
								{...wrapperProps}
								style="{typeof wrapperProps.style === 'string'
									? wrapperProps.style
									: ''}; z-index: 60;"
							>
								<div
									{...props}
									in:dropdownTransition|global={{ duration: 140 }}
									out:dropdownTransition={{ duration: 110 }}
									class="min-w-40 rounded-md border border-line bg-surface-elevated p-1 text-xs text-ink outline-none"
									style="box-shadow: var(--shadow-popover);"
								>
									{#if item.peekable && onPeekItem}
										<DropdownMenu.Item
											onSelect={() => onPeekItem(item)}
											class="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-ink-secondary transition-colors outline-none data-highlighted:bg-surface-hover data-highlighted:text-ink"
										>
											<Icon name="sidePeek" class="size-3.5 shrink-0" />
											<span>{labels?.openInSidePeek ?? 'Open in side peek'}</span>
										</DropdownMenu.Item>
									{/if}

									<DropdownMenu.Item
										onSelect={() => {
											window.open(item.href, '_blank', 'noopener,noreferrer');
										}}
										class="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-ink-secondary transition-colors outline-none data-highlighted:bg-surface-hover data-highlighted:text-ink"
									>
										<ArrowTopRight class="size-3.5 shrink-0" />
										<span>{labels?.openInNewTab ?? 'Open in new tab'}</span>
									</DropdownMenu.Item>

									<DropdownMenu.Item
										onSelect={() => {
											void copyLink(item.href);
										}}
										class="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-ink-secondary transition-colors outline-none data-highlighted:bg-surface-hover data-highlighted:text-ink"
									>
										<Link2 class="size-3.5 shrink-0" />
										<span>{labels?.copyLink ?? 'Copy link'}</span>
									</DropdownMenu.Item>
								</div>
							</div>
						{/if}
					{/snippet}
				</DropdownMenu.Content>
			</DropdownMenu.Portal>
		</DropdownMenu.Root>
	</li>
{/snippet}

<!-- Layout spacer for docked mode (SSR-sized to prevent first-paint layout shift) -->
<div
	aria-hidden="true"
	class="hidden h-svh shrink-0 md:block {hydrated
		? 'transition-[width] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
		: ''}"
	style="width: {isDockedSpacer ? SIDEBAR_WIDTH : 0}px;"
></div>

<aside
	inert={!isVisible}
	aria-label={labels?.navigation ?? 'Sidebar navigation'}
	aria-hidden={!isVisible}
	onmouseenter={() => {
		if (isFloating) onPeekEnter?.();
	}}
	onmouseleave={() => {
		if (isFloating && openMenuId === null) onPeekLeave?.();
	}}
	class="fixed left-0 flex flex-col overflow-hidden bg-surface-secondary select-none {hydrated
		? 'transition-[translate,transform,opacity] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
		: 'max-md:pointer-events-none max-md:-translate-x-[280px] max-md:opacity-0'} {mobile
		? 'top-0 bottom-0 z-50 border-r border-line'
		: isFloating
			? 'top-10 bottom-3 z-40 rounded-r-md border border-l-0 border-line'
			: 'top-0 bottom-0 z-40 border-r border-line-subtle'} {isVisible
		? 'translate-x-0 opacity-100'
		: 'pointer-events-none -translate-x-[280px] opacity-0'}"
	style="width: {SIDEBAR_WIDTH}px; {isFloating || mobile
		? 'box-shadow: var(--shadow-popover);'
		: ''}"
>
	{#if !isFloating}
		<div class="flex h-9 shrink-0 items-center px-2.5">
			<Skeleton
				id="sidebar-toggle"
				loading={isInitialLoading}
				label={labels?.loadingSidebar ?? 'Loading sidebar'}
			>
				<Tooltip text={labels?.closeSidebar ?? 'Close sidebar'} side="right">
					{#snippet trigger({ props })}
						<button
							{...props}
							type="button"
							onclick={onToggle}
							aria-label={labels?.closeSidebar ?? 'Close sidebar'}
							class="skullet-block flex size-6 items-center justify-center rounded text-ink-secondary transition-colors hover:bg-surface-hover hover:text-ink active:scale-95"
						>
							<PanelLeft class="size-4" />
						</button>
					{/snippet}
				</Tooltip>
			</Skeleton>
		</div>
	{/if}

	{#if onOpenSearch}
		<div class="px-2.5 pb-2.5 {isFloating ? 'pt-2.5' : ''}">
			<Skeleton id="sidebar-search" loading={isInitialLoading}>
				<button
					type="button"
					onclick={() => onOpenSearch?.()}
					aria-label={labels?.openQuickSearch ?? 'Open quick search'}
					class="skullet-block flex w-full items-center justify-between gap-2 rounded-md border border-line bg-surface/60 px-2.5 py-1 text-left transition-colors hover:border-line-strong hover:bg-surface"
				>
					<span class="truncate text-[13px] text-ink-muted">
						{labels?.searchPlaceholder ?? 'Search…'}
					</span>
					<Kbd>Ctrl+K</Kbd>
				</button>
			</Skeleton>
		</div>
	{/if}

	{#if navItems.length > 0}
		<nav aria-label={labels?.primarySections ?? 'Primary sections'} class="flex items-center gap-1 px-2.5 pb-2">
			<div class="min-w-0 flex-1">
				<div class="relative isolate max-w-full min-w-0">
					{#if canScrollNavLeft}
						<div
							class="pointer-events-none absolute top-0 bottom-0 left-0 z-20 flex items-center bg-gradient-to-r from-surface-secondary via-surface-secondary/90 to-transparent pr-2.5"
						>
							<button
								type="button"
								onclick={() => scrollNav(-1)}
								aria-label={labels?.scrollLeft ?? 'Scroll left'}
								class="pointer-events-auto flex size-6 items-center justify-center rounded border border-line-subtle bg-surface-secondary text-ink-secondary transition-colors hover:bg-surface-hover hover:text-ink active:scale-95"
							>
								<ChevronLeft class="size-3.5" />
							</button>
						</div>
					{/if}

					<div
						bind:this={navScrollEl}
						onscroll={updateNavScrollButtons}
						class="no-scrollbar max-w-full overflow-x-auto"
					>
						<div
							use:navMotion={{
								nav: effectiveActiveNav,
								items: navItems,
								itemsKey: navItemsKey
							}}
							class="relative inline-flex min-w-full items-center gap-0.5"
						>
							<div
								data-nav-pill
								aria-hidden="true"
								class="pointer-events-none absolute top-0 left-0 h-7 rounded bg-surface-active"
							></div>

							{#each navItems as nav (nav.id)}
								{@const isActive = effectiveActiveNav === nav.id}
								<Tooltip
									text={nav.label}
									side="bottom"
									disabled={isActive && nav.label === nav.shortLabel}
								>
									{#snippet trigger({ props })}
										<button
											{...props}
											type="button"
											onclick={() => onSelectNav?.(nav.id)}
											aria-current={isActive ? 'page' : undefined}
											class="relative z-10 flex h-7 shrink-0 items-center rounded px-1.5 text-[13px] transition-colors {isActive
												? 'text-ink'
												: 'text-ink-secondary hover:bg-surface-hover hover:text-ink'}"
										>
											<Icon nav={nav.icon} class="size-4 shrink-0" />
											<span
												data-nav-wrap={nav.id}
												class="inline-flex overflow-hidden whitespace-nowrap"
												style="width: 0px; margin-left: 0px; opacity: 0;"
											>
												<span data-nav-text={nav.id} class="font-medium">{nav.shortLabel}</span>
											</span>
										</button>
									{/snippet}
								</Tooltip>
							{/each}
						</div>
					</div>

					{#if canScrollNavRight}
						<div
							class="pointer-events-none absolute top-0 right-0 bottom-0 z-20 flex items-center bg-gradient-to-l from-surface-secondary via-surface-secondary/90 to-transparent pl-2.5"
						>
							<button
								type="button"
								onclick={() => scrollNav(1)}
								aria-label={labels?.scrollRight ?? 'Scroll right'}
								class="pointer-events-auto flex size-6 items-center justify-center rounded border border-line-subtle bg-surface-secondary text-ink-secondary transition-colors hover:bg-surface-hover hover:text-ink active:scale-95"
							>
								<ChevronRight class="size-3.5" />
							</button>
						</div>
					{/if}
				</div>
			</div>

			{@render navExtra?.()}
		</nav>
	{/if}

	<div class="sidebar-scroll flex-1 overflow-y-auto px-2 pb-4">
		<Skeleton
			id="sidebar-sections"
			data={isInitialLoading ? null : visibleSections}
			sample={sampleSections}
			empty={!loading && !error && visibleSections.length === 0}
			error={error && sections.length === 0 ? error : undefined}
			label={labels?.loadingItems ?? 'Loading navigation'}
		>
			{#snippet children(renderedSections: SidebarSection[])}
				{#each renderedSections as section (section.id)}
					{@const sectionKey = `major:${section.id}`}
					{@const isSectionCollapsed = !!collapsedGroups[sectionKey]}
					<section class="mt-3.5 first:mt-1">
						<button
							type="button"
							onclick={() => toggleGroup(sectionKey)}
							aria-expanded={!isSectionCollapsed}
							class="group/hdr mb-0.5 flex w-full items-center justify-between rounded px-2 py-1 text-left text-[11px] font-medium text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink-secondary"
						>
							<span class="truncate">{section.label}</span>
							{#if isSectionCollapsed}
								<ChevronRight class="size-3 shrink-0 opacity-80" />
							{:else}
								<ChevronDown
									class="size-3 shrink-0 transition-opacity {mobile
										? 'opacity-70'
										: 'opacity-0 group-hover/hdr:opacity-70'}"
								/>
							{/if}
						</button>

						{#if !isSectionCollapsed}
							<div transition:collapseHeight>
								{#if section.items && section.items.length > 0}
									<ul class="space-y-0.5">
										{#each section.items as item (item.id)}
											{@render sidebarItemRow(item, false)}
										{/each}
									</ul>
								{/if}

								{#if section.subgroups && section.subgroups.length > 0}
									<div class="space-y-0.5">
										{#each section.subgroups as sub (sub.id)}
											{@const subKey = `sub:${sub.id}`}
											{@const isSubCollapsed = !!collapsedGroups[subKey]}
											<div>
												<button
													type="button"
													onclick={() => toggleGroup(subKey)}
													aria-expanded={!isSubCollapsed}
													class="flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-left text-[13px] font-medium text-ink/85 transition-colors hover:bg-surface-hover hover:text-ink"
												>
													{#if isSubCollapsed}
														<ChevronRight class="size-3.5 shrink-0 text-ink-muted" />
													{:else}
														<ChevronDown class="size-3.5 shrink-0 text-ink-muted" />
													{/if}
													<span class="min-w-0 flex-1 truncate">{sub.label}</span>
													<span
														class="shrink-0 font-num text-[11px] font-normal text-ink-muted tabular-nums"
													>
														{sub.items.length}
													</span>
												</button>

												{#if !isSubCollapsed}
													<ul transition:collapseHeight class="mt-0.5 space-y-0.5">
														{#each sub.items as item (item.id)}
															{@render sidebarItemRow(item, true)}
														{/each}
													</ul>
												{/if}
											</div>
										{/each}
									</div>
								{/if}
							</div>
						{/if}
					</section>
				{/each}
			{/snippet}

			{#snippet emptyMessage()}
				<p class="px-2 py-6 text-center text-xs text-ink-muted">
					{labels?.noMatchingItems ?? 'No items'}
				</p>
			{/snippet}

			{#snippet errorMessage(err)}
				<div class="space-y-2 px-2 py-6 text-center">
					<p class="text-xs text-status-error">{String(err)}</p>
					{#if onRetry}
						<button
							type="button"
							onclick={onRetry}
							class="inline-flex items-center gap-1.5 rounded border border-line px-2.5 py-1 text-xs text-ink-secondary transition-colors hover:bg-surface-hover hover:text-ink"
						>
							<Reload class="size-3" />
							<span>{labels?.retry ?? 'Retry'}</span>
						</button>
					{/if}
				</div>
			{/snippet}
		</Skeleton>
	</div>
</aside>
