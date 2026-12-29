<script lang="ts">
	import home from '#lib/data/home.json';
	import { appState, type ThemeMode } from '#lib/stores/app.svelte.js';

	const brandParts = (() => {
		const dot = home.site.indexOf('.');
		if (dot <= 0) return { base: home.site, suffix: '' };
		return { base: home.site.slice(0, dot), suffix: home.site.slice(dot) };
	})();

	const THEME_OPTIONS: Array<{ id: ThemeMode; label: string }> = [
		{ id: 'system', label: 'Auto' },
		{ id: 'light', label: 'Light' },
		{ id: 'dark', label: 'Dark' }
	];
</script>

<header class="site-header">
	<div class="site-header__top">
		<a class="site-brand" href="/">{brandParts.base}<span>{brandParts.suffix}</span></a>
		<label class="theme-picker">
			Theme
			<select
				value={appState.theme}
				onchange={(event) => appState.setTheme(event.currentTarget.value as ThemeMode)}
			>
				{#each THEME_OPTIONS as option (option.id)}
					<option value={option.id}>{option.label}</option>
				{/each}
			</select>
		</label>
	</div>
</header>
