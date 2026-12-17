import home from '#lib/data/home.json';
import type { BreadcrumbCrumb, BreadcrumbRoot } from '#lib/patterns/breadcrumb/breadcrumb.js';
import type { PaletteItem, PaletteSectionDef } from '#lib/patterns/command-palette/palette.js';
import type { SidebarNavItem, SidebarSection } from '#lib/patterns/sidebar/sidebar.js';
import type { NavIconKind } from '#lib/ui/icon/icons.js';

const CATEGORY_ICONS: Record<string, NavIconKind> = {
	Media: 'layers',
	Web: 'globe',
	Network: 'network',
	Sites: 'home',
	Code: 'code'
};

export function isExternalHref(href: string): boolean {
	return /^https?:\/\//.test(href);
}

export const SIDEBAR_NAV_ITEMS: SidebarNavItem[] = [
	{ id: 'all', label: 'All', shortLabel: 'All', href: '/', icon: 'home' },
	...home.groups.map((group) => ({
		id: group.category.toLowerCase(),
		label: group.category,
		shortLabel: group.category,
		href: group.items.find((i) => !isExternalHref(i.href))?.href,
		icon: CATEGORY_ICONS[group.category] ?? 'folder'
	}))
];

export const SIDEBAR_SECTIONS: SidebarSection[] = [
	...home.groups.map((group) => ({
		id: group.category.toLowerCase(),
		navId: group.category.toLowerCase(),
		label: group.category,
		items: group.items.map((item) => ({
			id: item.href,
			navId: group.category.toLowerCase(),
			label: item.name,
			href: item.href
		}))
	})),
	...home.elsewhere.groups.map((group) => ({
		id: `elsewhere-${group.category.toLowerCase()}`,
		navId: 'all',
		label: group.category,
		items: group.items.map((item) => ({
			id: item.href,
			navId: 'all',
			label: item.name,
			href: item.href
		}))
	}))
];

export function buildBreadcrumbRoot(
	pathname: string,
	faviconSrc: string,
	onNavigateHome: () => void
): BreadcrumbRoot {
	return {
		label: home.site,
		href: '/',
		faviconSrc,
		onNavigateHome,
		items: [
			{
				id: 'home',
				label: 'Index',
				href: '/',
				icon: 'home',
				active: pathname === '/'
			},
			...home.groups.map((group) => ({
				id: group.category.toLowerCase(),
				label: group.category,
				href: group.items.find((i) => !isExternalHref(i.href))?.href ?? '/',
				icon: CATEGORY_ICONS[group.category] ?? 'folder',
				active: group.items.some((item) => item.href === pathname),
				children: group.items.map((item) => ({
					id: item.href,
					label: item.name,
					href: item.href,
					active: item.href === pathname
				}))
			}))
		]
	};
}

export function buildBreadcrumbs(pathname: string): BreadcrumbCrumb[] {
	if (pathname === '/') return [];

	for (const group of home.groups) {
		const match = group.items.find((item) => item.href === pathname);
		if (match) {
			return [
				{
					label: group.category,
					siblings: home.groups.map((g) => ({
						id: g.category.toLowerCase(),
						label: g.category,
						href: g.items.find((i) => !isExternalHref(i.href))?.href ?? '/',
						active: g.category === group.category
					}))
				},
				{
					label: match.name,
					siblings: group.items.map((item) => ({
						id: item.href,
						label: item.name,
						href: item.href,
						active: item.href === pathname
					}))
				}
			];
		}
	}

	const fallbackLabel = pathname.split('/').filter(Boolean).at(-1) ?? pathname;
	return [{ label: fallbackLabel, siblings: [] }];
}

export const PALETTE_SECTIONS: PaletteSectionDef[] = [
	{ id: 'tools', label: 'Tools' },
	{ id: 'elsewhere', label: 'Elsewhere' },
	{ id: 'commands', label: 'Commands' }
];

export function buildPaletteItems(actions: {
	isDark: boolean;
	toggleTheme: () => void;
	toggleFullWidth: () => void;
}): PaletteItem[] {
	const tools: PaletteItem[] = home.groups.flatMap((group) =>
		group.items.map((item) => ({
			id: `tool:${item.href}`,
			section: 'tools',
			label: item.name,
			description: `${group.category} / ${item.note}`,
			keywords: `${item.name} ${item.note} ${group.category} ${item.href}`,
			href: item.href
		}))
	);

	const elsewhere: PaletteItem[] = home.elsewhere.groups.flatMap((group) =>
		group.items.map((item) => ({
			id: `ext:${item.href}`,
			section: 'elsewhere',
			label: item.name,
			description: `${group.category} / ${item.note}`,
			keywords: `${item.name} ${item.note} ${group.category}`,
			href: item.href
		}))
	);

	const commands: PaletteItem[] = [
		{
			id: 'cmd:home',
			section: 'commands',
			label: 'Back to index',
			description: `Return to ${home.site}`,
			keywords: 'home index overview',
			href: '/'
		},
		{
			id: 'cmd:theme',
			section: 'commands',
			label: actions.isDark ? 'Switch to light mode' : 'Switch to dark mode',
			description: 'Toggle interface color theme',
			keywords: 'theme dark light appearance',
			action: actions.toggleTheme
		},
		{
			id: 'cmd:width',
			section: 'commands',
			label: 'Toggle full width',
			description: 'Switch between standard and full width layout',
			keywords: 'width layout full wide',
			action: actions.toggleFullWidth
		}
	];

	return [...tools, ...elsewhere, ...commands];
}
