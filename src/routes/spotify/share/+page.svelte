<script lang="ts">
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import { isHttpError, resolveSpotifyTrack, type SpotifyTrack } from '#lib';
	import PageShell from '#lib/components/PageShell.svelte';
	import Guide from './Guide.mdx';
	import TrackCard from './TrackCard.svelte';

	let track = $state<SpotifyTrack | null>(null);
	let loading = $state(false);
	let errorMessage = $state<string | null>(null);

	const rawUrl = $derived.by(() => {
		if (!browser) return '';
		const params = page.url.searchParams;
		return (
			params.get('url')?.trim() ||
			params.get('trackId')?.trim() ||
			params.get('id')?.trim() ||
			''
		);
	});

	const preview = $derived.by(() => {
		if (!browser) return true;
		const param = page.url.searchParams.get('preview');
		return param !== 'false' && param !== '0';
	});

	$effect(() => {
		if (!browser) return;

		const targetUrl = rawUrl;
		const withPreview = preview;

		if (!targetUrl) {
			track = null;
			loading = false;
			errorMessage = null;
			return;
		}

		let cancelled = false;
		loading = true;
		errorMessage = null;

		void resolveSpotifyTrack(targetUrl, { preview: withPreview })
			.then((resolved) => {
				if (cancelled) return;
				track = resolved;
			})
			.catch((err: unknown) => {
				if (cancelled) return;
				track = null;
				errorMessage = isHttpError(err)
					? err.message
					: err instanceof Error
						? err.message
						: 'Failed to resolve Spotify track.';
			})
			.finally(() => {
				if (!cancelled) loading = false;
			});

		return () => {
			cancelled = true;
		};
	});
</script>

{#if !browser}
	<div class="min-h-svh bg-surface"></div>
{:else if !rawUrl}
	<Guide />
{:else if track}
	<TrackCard {track} />
{:else if loading}
	<div class="min-h-svh bg-surface"></div>
{:else if errorMessage}
	<PageShell prose>
		<h1>Spotify Share—Unavailable</h1>
		<p>{errorMessage}</p>
	</PageShell>
{/if}
