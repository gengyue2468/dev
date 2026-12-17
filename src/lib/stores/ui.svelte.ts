import { createJSONStorage, persist } from 'zustand/middleware';
import { createStore } from 'zustand/vanilla';

export type ThemeMode = 'light' | 'dark' | 'system';

export interface UiPersistedState {
	theme: ThemeMode;
	fullWidth: boolean;
	sidebarOpen: boolean;
	collapsedGroups: Record<string, boolean>;
}

export interface UiStoreState extends UiPersistedState {
	setTheme: (next: ThemeMode) => void;
	setFullWidth: (next: boolean) => void;
	toggleFullWidth: () => void;
	setSidebarOpen: (next: boolean) => void;
	toggleSidebarOpen: () => void;
	toggleGroupCollapsed: (groupId: string) => void;
	setGroupCollapsed: (groupId: string, collapsed: boolean) => void;
}

export const UI_STORAGE_KEY = 'design:state';

const memoryStorage: Storage = {
	length: 0,
	clear() {},
	getItem() {
		return null;
	},
	key() {
		return null;
	},
	removeItem() {},
	setItem() {}
};

export function createUiStore(storageKey = UI_STORAGE_KEY) {
	return createStore<UiStoreState>()(
		persist(
			(set) => ({
				theme: 'system',
				fullWidth: false,
				sidebarOpen: true,
				collapsedGroups: {},

				setTheme: (next) => set({ theme: next }),
				setFullWidth: (next) => set({ fullWidth: next }),
				toggleFullWidth: () => set((s) => ({ fullWidth: !s.fullWidth })),
				setSidebarOpen: (next) => set({ sidebarOpen: next }),
				toggleSidebarOpen: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
				toggleGroupCollapsed: (groupId) =>
					set((s) => ({
						collapsedGroups: {
							...s.collapsedGroups,
							[groupId]: !s.collapsedGroups[groupId]
						}
					})),
				setGroupCollapsed: (groupId, collapsed) =>
					set((s) => ({
						collapsedGroups: {
							...s.collapsedGroups,
							[groupId]: collapsed
						}
					}))
			}),
			{
				name: storageKey,
				version: 1,
				storage: createJSONStorage(() =>
					typeof window !== 'undefined' ? window.localStorage : memoryStorage
				),
				partialize: (state): UiPersistedState => ({
					theme: state.theme,
					fullWidth: state.fullWidth,
					sidebarOpen: state.sidebarOpen,
					collapsedGroups: state.collapsedGroups
				})
			}
		)
	);
}

export const uiStore = createUiStore();

class ReactiveUiState {
	state = $state<UiStoreState>(uiStore.getState());

	constructor() {
		uiStore.subscribe((next) => {
			this.state = next;
		});
	}
}

export const uiState = new ReactiveUiState();
