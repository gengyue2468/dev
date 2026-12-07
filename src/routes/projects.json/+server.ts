import { json } from '@sveltejs/kit';
import home from '#lib/data/home.json';
import type { RequestHandler } from './$types';

export const prerender = true;

const ORIGIN = `https://${home.site}`;

function resolveHref(href: string): string {
	if (/^https?:\/\//.test(href)) return href;
	return `${ORIGIN}${href.startsWith('/') ? href : `/${href}`}`;
}

export const GET: RequestHandler = () => {
	const grouped = Object.fromEntries(
		home.groups.map((group) => [
			group.category,
			group.items.map((item) => ({
				name: item.name,
				note: item.note,
				href: resolveHref(item.href)
			}))
		])
	);

	return json(grouped, {
		headers: {
			'Access-Control-Allow-Origin': '*',
			'Cache-Control': 'public, max-age=300'
		}
	});
};
