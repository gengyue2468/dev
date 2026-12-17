export interface PaletteSectionDef {
	id: string;
	label: string;
}

export interface PaletteItem<TMeta = unknown> {
	id: string;
	section: string;
	label: string;
	description?: string;
	keywords: string;
	href?: string;
	action?: () => void;
	meta?: TMeta;
}

export interface PaletteGroup<TMeta = unknown> {
	section: string;
	label: string;
	items: Array<{ item: PaletteItem<TMeta>; flatIndex: number }>;
}

export function filterPaletteItems<TMeta>(
	items: PaletteItem<TMeta>[],
	query: string,
	scope = 'all'
): PaletteItem<TMeta>[] {
	const q = query.trim().toLowerCase();
	const terms = q ? q.split(/\s+/).filter(Boolean) : [];
	return items.filter((item) => {
		if (scope !== 'all' && item.section !== scope) return false;
		if (terms.length === 0) return true;
		const haystack = `${item.label} ${item.description ?? ''} ${item.keywords}`.toLowerCase();
		return terms.every((term) => haystack.includes(term));
	});
}

export function groupPaletteResults<TMeta>(
	items: PaletteItem<TMeta>[],
	sections: PaletteSectionDef[]
): PaletteGroup<TMeta>[] {
	const groups: PaletteGroup<TMeta>[] = [];
	let flatIndex = 0;

	const orderedSections =
		sections.length > 0
			? sections
			: Array.from(new Set(items.map((item) => item.section))).map((id) => ({ id, label: id }));

	for (const sec of orderedSections) {
		const sectionItems = items.filter((item) => item.section === sec.id);
		if (sectionItems.length === 0) continue;
		groups.push({
			section: sec.id,
			label: sec.label,
			items: sectionItems.map((item) => ({ item, flatIndex: flatIndex++ }))
		});
	}
	return groups;
}
