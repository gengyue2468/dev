import type { NavIconKind } from '../../ui/icon/icons.js';

export interface SidebarNavItem {
	id: string;
	label: string;
	shortLabel: string;
	href?: string;
	icon: NavIconKind;
}

export interface SidebarItem {
	id: string;
	navId?: string;
	label: string;
	href: string;
	peekable?: boolean;
}

export interface SidebarSubgroup {
	id: string;
	label: string;
	items: SidebarItem[];
}

export interface SidebarSection {
	id: string;
	navId?: string;
	label: string;
	items?: SidebarItem[];
	subgroups?: SidebarSubgroup[];
}
