<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import home from '#lib/data/home.json';
	import { appState, type ThemeMode } from '#lib/stores/app.svelte.js';
	import CanonicalIcon from '#lib/ui/icon/CanonicalIcon.svelte';
	import { isExternalHref } from '#lib/utils/href.js';

	interface Props {
		open: boolean;
		mobileOpen: boolean;
		onCloseMobile: () => void;
		onToggleMobile: () => void;
		onToggle: () => void;
	}

	let { open, mobileOpen, onCloseMobile, onToggleMobile, onToggle }: Props = $props();

	type NavItem = { name: string; note: string; href: string; external: boolean };
	type NavGroup = { id: string; label: string; icon: string; items: NavItem[] };

	const CATEGORY_ICONS: Record<string, string> = {
		Media: 'notifications',
		Web: 'layout-grid',
		Network: 'status'
	};

	const brandParts = (() => {
		const dot = home.site.indexOf('.');
		if (dot <= 0) return { base: home.site, suffix: '' };
		return { base: home.site.slice(0, dot), suffix: home.site.slice(dot) };
	})();

	const groups: NavGroup[] = home.groups.map((group) => ({
		id: group.category.toLowerCase(),
		label: group.category,
		icon: CATEGORY_ICONS[group.category] ?? 'layout-grid',
		items: group.items.map((item) => ({
			...item,
			external: isExternalHref(item.href)
		}))
	}));

	const THEME_OPTIONS: Array<{ id: ThemeMode; label: string }> = [
		{ id: 'system', label: 'Auto' },
		{ id: 'light', label: 'Light' },
		{ id: 'dark', label: 'Dark' }
	];

	let closedGroups = $state<Record<string, boolean>>({});

	function isPathActive(pathname: string, href: string): boolean {
		if (isExternalHref(href)) return false;
		if (href === '/') return pathname === '/';
		return pathname === href || pathname.startsWith(`${href}/`);
	}

	function isItemActive(href: string): boolean {
		return isPathActive(page.url.pathname, href);
	}

	function isGroupActive(group: NavGroup): boolean {
		return group.items.some((item) => isItemActive(item.href));
	}

	function isGroupOpen(id: string): boolean {
		return !closedGroups[id];
	}

	function toggleGroup(id: string) {
		if (!open && !mobileOpen) {
			onToggle();
			closedGroups = { ...closedGroups, [id]: false };
			return;
		}
		closedGroups = { ...closedGroups, [id]: !closedGroups[id] };
	}

	afterNavigate(({ to }) => {
		const pathname = to?.url.pathname ?? page.url.pathname;
		const active = groups.find((group) =>
			group.items.some((item) => isPathActive(pathname, item.href))
		);
		if (active && closedGroups[active.id]) {
			closedGroups = { ...closedGroups, [active.id]: false };
		}
	});
</script>

<header class="l-navigation-bar sidebar-mobile-bar">
	<a class="sidebar-brand" href="/" onclick={onCloseMobile}>
		{brandParts.base}<span>{brandParts.suffix}</span>
	</a>
	<button
		class="sidebar-mobile-button"
		type="button"
		aria-label="Open navigation"
		aria-expanded={mobileOpen}
		aria-controls="main-navigation"
		onclick={onToggleMobile}
	>
		<CanonicalIcon name="menu" />
		<span>Menu</span>
	</button>
</header>

{#if mobileOpen}
	<button class="nav-backdrop" type="button" aria-label="Close navigation" onclick={onCloseMobile}
	></button>
{/if}

<nav
	id="main-navigation"
	aria-label="Main navigation"
	class="l-navigation sidebar {open ? 'is-pinned' : 'is-collapsed'} {mobileOpen
		? 'is-mobile-open'
		: ''}"
>
	<div class="sidebar-inner">
		<div class="sidebar-header">
			<a class="sidebar-brand" href="/" onclick={onCloseMobile}>
				{brandParts.base}<span>{brandParts.suffix}</span>
			</a>
			<button
				class="sidebar-close"
				type="button"
				aria-label="Close navigation"
				onclick={onCloseMobile}
			>
				<CanonicalIcon name="close" />
			</button>
		</div>

		<ul class="sidebar-list">
			<li>
				<a
					class={['sidebar-link', { 'sidebar-link--active': page.url.pathname === '/' }]}
					href="/"
					aria-current={page.url.pathname === '/' ? 'page' : undefined}
					title={!open ? 'Overview' : undefined}
					onclick={onCloseMobile}
				>
					<CanonicalIcon name="switcher-dashboard" class="sidebar-link__icon" />
					<span class="sidebar-link__label">Overview</span>
				</a>
			</li>

			{#each groups as group (group.id)}
				{@const groupOpen = isGroupOpen(group.id)}
				<li>
					<button
						class={[
							'sidebar-link',
							'sidebar-group',
							{ 'sidebar-group--active': isGroupActive(group) }
						]}
						type="button"
						aria-label={group.label}
						aria-expanded={groupOpen && (open || mobileOpen)}
						aria-controls={`sidebar-group-${group.id}`}
						title={!open ? group.label : undefined}
						onclick={() => toggleGroup(group.id)}
					>
						<CanonicalIcon name={group.icon} class="sidebar-link__icon" />
						<span class="sidebar-link__label">{group.label}</span>
						<CanonicalIcon
							name={groupOpen ? 'chevron-down' : 'chevron-right'}
							class="sidebar-group__chevron"
						/>
					</button>
					<ul id={`sidebar-group-${group.id}`} class="sidebar-sublist" hidden={!groupOpen}>
						{#each group.items as item (item.href)}
							{@const active = isItemActive(item.href)}
							<li>
								<a
									class={['sidebar-sublink', { 'sidebar-sublink--active': active }]}
									href={item.href}
									target={item.external ? '_blank' : undefined}
									rel={item.external ? 'noopener noreferrer' : undefined}
									aria-current={active ? 'page' : undefined}
									title={!open ? item.name : undefined}
									onclick={onCloseMobile}
								>
									{item.name}
								</a>
							</li>
						{/each}
					</ul>
				</li>
			{/each}
		</ul>

		<div class="sidebar-footer">
			<div class="sidebar-controls">
				<label class="sidebar-field" title="Theme">
					<svg
						viewBox="0 0 24 24"
						width="20"
						height="20"
						fill="none"
						stroke="currentColor"
						stroke-width="1.7"
						aria-hidden="true"
					>
						<circle cx="12" cy="12" r="9" />
						<path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" stroke="none" />
					</svg>
					<select
						aria-label="Theme"
						value={appState.theme}
						onchange={(event) => appState.setTheme(event.currentTarget.value as ThemeMode)}
					>
						{#each THEME_OPTIONS as option (option.id)}
							<option value={option.id}>{option.label}</option>
						{/each}
					</select>
				</label>
			</div>
			<div class="sidebar-footer__toggle">
				<button
					class="sidebar-collapse"
					type="button"
					aria-label={open ? 'Collapse navigation' : 'Expand navigation'}
					aria-expanded={open}
					aria-controls="main-navigation"
					title={open ? 'Collapse navigation' : 'Expand navigation'}
					onclick={onToggle}
				>
					<CanonicalIcon name={open ? 'collapse-side-nav' : 'expand-side-nav'} />
				</button>
			</div>
		</div>
	</div>
</nav>
