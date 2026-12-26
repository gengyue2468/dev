export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'design:state';
const isBrowser = typeof window !== 'undefined';

interface PersistedState {
	theme: ThemeMode;
	sidebarOpen: boolean;
}

function readPersisted(): PersistedState {
	const fallback: PersistedState = { theme: 'system', sidebarOpen: true };
	if (!isBrowser) return fallback;

	try {
		const raw = window.localStorage.getItem(STORAGE_KEY);
		if (!raw) return fallback;
		const state = (JSON.parse(raw) as { state?: Record<string, unknown> }).state;
		if (!state) return fallback;
		const theme =
			state.theme === 'light' || state.theme === 'dark' || state.theme === 'system'
				? state.theme
				: fallback.theme;
		const sidebarOpen =
			typeof state.sidebarOpen === 'boolean' ? state.sidebarOpen : fallback.sidebarOpen;
		return { theme, sidebarOpen };
	} catch {
		return fallback;
	}
}

function getSystemTheme(): ResolvedTheme {
	if (!isBrowser) return 'light';
	return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(resolved: ResolvedTheme) {
	if (!isBrowser) return;
	const isDark = resolved === 'dark';
	document.documentElement.classList.toggle('dark', isDark);
	document.documentElement.classList.toggle('is-dark', isDark);
}

class AppState {
	theme = $state<ThemeMode>(readPersisted().theme);
	sidebarOpen = $state(readPersisted().sidebarOpen);
	system = $state<ResolvedTheme>(getSystemTheme());

	resolved = $derived<ResolvedTheme>(this.theme === 'system' ? this.system : this.theme);
	isDark = $derived(this.resolved === 'dark');

	init() {
		if (!isBrowser) return () => {};

		this.system = getSystemTheme();
		applyTheme(this.resolved);

		const media = window.matchMedia('(prefers-color-scheme: dark)');
		const handleChange = (event: MediaQueryListEvent) => {
			this.system = event.matches ? 'dark' : 'light';
			if (this.theme === 'system') applyTheme(this.system);
		};

		media.addEventListener('change', handleChange);
		return () => media.removeEventListener('change', handleChange);
	}

	setTheme(next: ThemeMode) {
		this.theme = next;
		applyTheme(this.resolved);
		this.persist();
	}

	setSidebarOpen(next: boolean) {
		this.sidebarOpen = next;
		this.persist();
	}

	toggleSidebarOpen() {
		this.setSidebarOpen(!this.sidebarOpen);
	}

	private persist() {
		if (!isBrowser) return;
		try {
			window.localStorage.setItem(
				STORAGE_KEY,
				JSON.stringify({
					state: { theme: this.theme, sidebarOpen: this.sidebarOpen },
					version: 1
				})
			);
		} catch {
			// Ignore unavailable or full storage.
		}
	}
}

export const appState = new AppState();
