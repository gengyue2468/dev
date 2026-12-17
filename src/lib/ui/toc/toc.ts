export interface TocItem {
	id: string;
	label: string;
	level: 2 | 3;
}

export function slugifyHeading(text: string): string {
	return text
		.trim()
		.toLowerCase()
		.replace(/[^\p{L}\p{N}\s-]/gu, '')
		.replace(/\s+/g, '-');
}

export function extractHeadings(container: HTMLElement, selector = 'h2, h3'): TocItem[] {
	const nodes = Array.from(container.querySelectorAll<HTMLElement>(selector));
	const used = new Map<string, number>();
	const items: TocItem[] = [];

	for (const node of nodes) {
		const label = node.textContent?.trim() ?? '';
		if (!label) continue;

		let id = node.id;
		if (!id) {
			const base = slugifyHeading(label) || 'section';
			const count = used.get(base) ?? 0;
			used.set(base, count + 1);
			id = count === 0 ? base : `${base}-${count}`;
			node.id = id;
		} else {
			used.set(id, (used.get(id) ?? 0) + 1);
		}

		items.push({
			id,
			label,
			level: node.tagName === 'H3' ? 3 : 2
		});
	}

	return items;
}
