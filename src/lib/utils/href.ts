export function isExternalHref(href: string): boolean {
	return /^https?:\/\//.test(href);
}

export function hrefRoute(href: string): string {
	return isExternalHref(href) ? new URL(href).host : href;
}
