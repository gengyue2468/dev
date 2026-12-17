<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { page } from '$app/state';
	import { DropdownMenu, Tooltip as BitsTooltip } from 'bits-ui';
	import { animate } from 'motion';
	import { SkulletProvider } from 'skullet/svelte';
	import {
		Desktop,
		DotsHorizontal,
		DoubleArrowRight,
		HamburgerMenu,
		MagnifyingGlass,
		Moon,
		Sun
	} from 'svelte-radix';
	import { theme, type ThemeMode } from '../../stores/theme.svelte.js';
	import { uiState, uiStore } from '../../stores/ui.svelte.js';
	import Button from '../../ui/button/Button.svelte';
	import Separator from '../../ui/separator/Separator.svelte';
	import Switch from '../../ui/switch/Switch.svelte';
	import Toaster from '../../ui/toaster/Toaster.svelte';
	import Tooltip from '../../ui/tooltip/Tooltip.svelte';
	import {
		EASE_OUT_EXPO,
		SKULLET_THEME,
		fadeTransition,
		scaleFadeTransition
	} from '../../utils/motion.js';
	import BreadcrumbNav, { type BreadcrumbLabels } from '../breadcrumb/BreadcrumbNav.svelte';
	import type { BreadcrumbCrumb, BreadcrumbRoot } from '../breadcrumb/breadcrumb.js';
	import CommandPalette, { type CommandPaletteLabels } from '../command-palette/CommandPalette.svelte';
	import type { PaletteItem, PaletteSectionDef } from '../command-palette/palette.js';
	import SharePopover, { type SharePopoverLabels } from '../share-popover/SharePopover.svelte';
	import Sidebar, { type SidebarLabels } from '../sidebar/Sidebar.svelte';
	import type { SidebarItem, SidebarNavItem, SidebarSection } from '../sidebar/sidebar.js';

	export interface AppShellLabels {
		openSidebar?: string;
		closeSidebar?: string;
		search?: string;
		pageOptions?: string;
		theme?: string;
		themeAuto?: string;
		themeLight?: string;
		themeDark?: string;
		fullWidth?: string;
		dismissToast?: string;
		sidebar?: SidebarLabels;
		breadcrumb?: BreadcrumbLabels;
		share?: SharePopoverLabels;
		palette?: CommandPaletteLabels;
	}

	interface Props {
		siteTitle: string;
		pageTitle?: string;
		breadcrumbRoot: BreadcrumbRoot;
		breadcrumbs?: BreadcrumbCrumb[];
		navItems?: SidebarNavItem[];
		sections: SidebarSection[];
		sampleSections?: SidebarSection[];
		loading?: boolean;
		error?: string | null;
		activeNav?: string;
		activeItemId?: string | null;
		homeNavId?: string;
		paletteItems?: PaletteItem[];
		paletteSections?: PaletteSectionDef[];
		flush?: boolean;
		onSelectNav?: (navId: string) => void;
		onPeekItem?: (item: SidebarItem) => void;
		onRetry?: () => void;
		labels?: AppShellLabels;
		headerExtra?: Snippet;
		pageOptionsExtra?: Snippet;
		palettePreview?: Snippet<[{ item: PaletteItem }]>;
		children: Snippet;
	}

	let {
		siteTitle,
		pageTitle,
		breadcrumbRoot,
		breadcrumbs = [],
		navItems = [],
		sections,
		sampleSections = [],
		loading = false,
		error = null,
		activeNav = 'home',
		activeItemId = null,
		homeNavId = 'home',
		paletteItems = [],
		paletteSections = [],
		flush = false,
		onSelectNav,
		onPeekItem,
		onRetry,
		labels,
		headerExtra,
		pageOptionsExtra,
		palettePreview,
		children
	}: Props = $props();

	const initialMobile =
		typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;

	let isMobile = $state(initialMobile);
	let mobileDrawerOpen = $state(false);
	let sidebarPeeking = $state(false);
	let commandOpen = $state(false);
	let mainEl = $state<HTMLElement | null>(null);
	let peekCloseTimer: ReturnType<typeof setTimeout> | null = null;

	const sidebarOpen = $derived(isMobile ? mobileDrawerOpen : uiState.state.sidebarOpen);
	const fullWidth = $derived(uiState.state.fullWidth);
	const resolvedPageTitle = $derived(pageTitle ?? breadcrumbs.at(-1)?.label ?? siteTitle);
	const hasPalette = $derived(paletteItems.length > 0);

	const themeOptions = $derived<Array<{ id: ThemeMode; label: string }>>([
		{ id: 'system', label: labels?.themeAuto ?? 'Auto' },
		{ id: 'light', label: labels?.themeLight ?? 'Light' },
		{ id: 'dark', label: labels?.themeDark ?? 'Dark' }
	]);

	onMount(() => theme.init());

	$effect(() => {
		const mq = window.matchMedia('(max-width: 767px)');
		const syncMobile = (matches: boolean) => {
			isMobile = matches;
			if (matches) {
				mobileDrawerOpen = false;
				sidebarPeeking = false;
			}
		};
		syncMobile(mq.matches);
		const onChange = (e: MediaQueryListEvent) => syncMobile(e.matches);
		mq.addEventListener('change', onChange);
		return () => mq.removeEventListener('change', onChange);
	});

	$effect(() => () => cancelPeekTimer());

	$effect(() => {
		void page.url.pathname;
		mainEl?.scrollTo({ top: 0 });
	});

	function cancelPeekTimer() {
		if (peekCloseTimer !== null) {
			clearTimeout(peekCloseTimer);
			peekCloseTimer = null;
		}
	}

	function openPeek() {
		if (sidebarOpen || isMobile) return;
		cancelPeekTimer();
		sidebarPeeking = true;
	}

	function scheduleClosePeek() {
		if (sidebarOpen || isMobile) return;
		cancelPeekTimer();
		peekCloseTimer = setTimeout(() => {
			sidebarPeeking = false;
			peekCloseTimer = null;
		}, 160);
	}

	function toggleSidebar() {
		cancelPeekTimer();
		if (isMobile) {
			mobileDrawerOpen = !mobileDrawerOpen;
		} else {
			uiStore.getState().toggleSidebarOpen();
		}
		sidebarPeeking = false;
	}

	function menuTransition(node: Element, params: { duration?: number } = {}) {
		return scaleFadeTransition(node, { duration: params.duration ?? 140, y: -4, scale: 0.96 });
	}

	function backdropFade(node: Element) {
		return fadeTransition(node, { duration: 180 });
	}

	function popIn(node: HTMLElement) {
		const controls = animate(
			node,
			{ opacity: [0, 1], scale: [0.9, 1] },
			{ duration: 0.16, ease: EASE_OUT_EXPO }
		);
		return {
			destroy() {
				controls.stop();
			}
		};
	}
</script>

<SkulletProvider theme={SKULLET_THEME} mode={theme.resolved} reveal="together">
	<BitsTooltip.Provider delayDuration={300}>
	<div class="flex h-svh overflow-hidden overscroll-none bg-surface text-ink">
		{#if !isMobile && !sidebarOpen && !sidebarPeeking}
			<div
				aria-hidden="true"
				onmouseenter={openPeek}
				class="fixed top-9 bottom-0 left-0 z-30 w-3"
			></div>
		{/if}

		{#if isMobile && sidebarOpen}
			<button
				type="button"
				transition:backdropFade
				onclick={() => (mobileDrawerOpen = false)}
				aria-label={labels?.closeSidebar ?? 'Close sidebar'}
				class="fixed inset-0 z-40 bg-black/45 backdrop-blur-[1px]"
			></button>
		{/if}

		<Sidebar
			open={sidebarOpen}
			peeking={sidebarPeeking}
			mobile={isMobile}
			{navItems}
			{sections}
			{sampleSections}
			{loading}
			{error}
			{activeNav}
			{activeItemId}
			{homeNavId}
			onToggle={toggleSidebar}
			{onSelectNav}
			onNavigate={() => {
				if (isMobile) mobileDrawerOpen = false;
			}}
			onOpenSearch={hasPalette
				? () => {
						if (isMobile) mobileDrawerOpen = false;
						commandOpen = !commandOpen;
					}
				: undefined}
			onPeekEnter={openPeek}
			onPeekLeave={scheduleClosePeek}
			{onPeekItem}
			{onRetry}
			labels={labels?.sidebar}
		/>

		<div bind:this={mainEl} class="sidebar-scroll flex min-w-0 flex-1 flex-col overflow-y-auto">
			<header
				class="sticky top-0 z-30 flex h-9 shrink-0 items-center justify-between gap-2 border-b border-line-subtle bg-surface pr-2.5 {sidebarOpen &&
				!isMobile
					? 'pl-5'
					: 'pl-3'}"
			>
				<div class="flex min-w-0 flex-1 items-center gap-1 text-[13px]">
					{#if !sidebarOpen || isMobile}
						<Tooltip text={labels?.openSidebar ?? 'Open sidebar'} side="bottom">
							{#snippet trigger({ props })}
								<button
									{...props}
									use:popIn
									type="button"
									onclick={toggleSidebar}
									onmouseenter={openPeek}
									onmouseleave={scheduleClosePeek}
									aria-label={labels?.openSidebar ?? 'Open sidebar'}
									class="group flex size-6 shrink-0 items-center justify-center rounded text-ink-secondary transition-colors hover:bg-surface-hover hover:text-ink active:scale-95"
								>
									<HamburgerMenu class="size-4 group-hover:hidden" />
									<DoubleArrowRight class="hidden size-4 group-hover:block" />
								</button>
							{/snippet}
						</Tooltip>
					{/if}

					<BreadcrumbNav
						root={breadcrumbRoot}
						crumbs={breadcrumbs}
						mobile={isMobile}
						labels={labels?.breadcrumb}
					/>
				</div>

				<div class="flex shrink-0 items-center gap-0.5">
					{@render headerExtra?.()}

					<SharePopover
						pageTitle={resolvedPageTitle}
						{siteTitle}
						labels={labels?.share}
					/>

					{#if hasPalette}
						<Tooltip text={labels?.search ?? 'Search (Ctrl+K)'} side="bottom">
							{#snippet trigger({ props })}
								<Button
									{...props}
									variant="ghost"
									size="icon-sm"
									onclick={() => (commandOpen = true)}
									aria-label={labels?.search ?? 'Search'}
								>
									<MagnifyingGlass class="size-3.5" />
								</Button>
							{/snippet}
						</Tooltip>
					{/if}

					<DropdownMenu.Root>
						<Tooltip text={labels?.pageOptions ?? 'Page options'} side="bottom">
							{#snippet trigger({ props: tipProps })}
								<DropdownMenu.Trigger
									{...tipProps}
									type="button"
									aria-label={labels?.pageOptions ?? 'Page options'}
									class="flex size-6 items-center justify-center rounded text-ink-secondary transition-colors hover:bg-surface-hover hover:text-ink active:scale-95"
								>
									<DotsHorizontal class="size-4" />
								</DropdownMenu.Trigger>
							{/snippet}
						</Tooltip>

						<DropdownMenu.Portal>
							<DropdownMenu.Content forceMount side="bottom" align="end" sideOffset={6}>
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
												in:menuTransition|global={{ duration: 140 }}
												out:menuTransition={{ duration: 110 }}
												class="w-60 rounded-md border border-line bg-surface-elevated p-2 text-xs text-ink outline-none"
												style="box-shadow: var(--shadow-popover);"
											>
												<div class="mb-2">
													<p
														class="mb-1.5 px-1 text-[10px] font-medium tracking-wide text-ink-muted uppercase"
													>
														{labels?.theme ?? 'Theme'}
													</p>
													<div class="grid grid-cols-3 gap-1">
														{#each themeOptions as opt (opt.id)}
															{@const active = theme.mode === opt.id}
															<button
																type="button"
																onclick={() => theme.set(opt.id)}
																class="flex items-center justify-center gap-1 rounded py-1 text-[11px] transition-colors {active
																	? 'bg-accent-soft font-medium text-accent'
																	: 'text-ink-secondary hover:bg-surface-hover hover:text-ink'}"
															>
																{#if opt.id === 'system'}
																	<Desktop class="size-3" />
																{:else if opt.id === 'light'}
																	<Sun class="size-3" />
																{:else}
																	<Moon class="size-3" />
																{/if}
																<span>{opt.label}</span>
															</button>
														{/each}
													</div>
												</div>

												{@render pageOptionsExtra?.()}

												{#if !isMobile}
													<Separator class="my-2" />

													<div
														class="flex w-full items-center justify-between rounded px-1.5 py-1 text-xs text-ink-secondary"
													>
														<span>{labels?.fullWidth ?? 'Full width'}</span>
														<Switch
															checked={fullWidth}
															onchange={(next: boolean) => uiStore.getState().setFullWidth(next)}
															aria-label={labels?.fullWidth ?? 'Full width'}
														/>
													</div>
												{/if}
											</div>
										</div>
									{/if}
								{/snippet}
							</DropdownMenu.Content>
						</DropdownMenu.Portal>
					</DropdownMenu.Root>
				</div>
			</header>

			{#if flush}
				<main class="flex min-h-0 flex-1 flex-col">
					{@render children()}
				</main>
			{:else}
				<main class="flex-1 px-4 pt-5 pb-10 sm:px-6 md:px-10">
					<div class={fullWidth ? 'w-full' : 'mx-auto w-full max-w-4xl'}>
						{@render children()}
					</div>
				</main>
			{/if}
		</div>
	</div>

	{#if hasPalette}
		<CommandPalette
			bind:open={commandOpen}
			items={paletteItems}
			sections={paletteSections}
			labels={labels?.palette}
			preview={palettePreview}
		/>
	{/if}

	<Toaster dismissLabel={labels?.dismissToast ?? 'Dismiss'} />
	</BitsTooltip.Provider>
</SkulletProvider>
