<script lang="ts">
	import { page } from '$app/state';
	import { isHttpError, resolveSpotifyTrack, type SpotifyTrack } from '#lib';
	import ErrorView from '#lib/components/ErrorView.svelte';
	import Guide from './Guide.mdx';
	import TrackCard from './TrackCard.svelte';

	let track = $state<SpotifyTrack | null>(null);
	let errorMessage = $state<string | null>(null);

	const rawUrl = $derived.by(() => {
		const params = page.url.searchParams;
		return (
			params.get('url')?.trim() || params.get('trackId')?.trim() || params.get('id')?.trim() || ''
		);
	});

	const preview = $derived.by(() => {
		const param = page.url.searchParams.get('preview');
		return param !== 'false' && param !== '0';
	});

	$effect(() => {
		const targetUrl = rawUrl;
		const withPreview = preview;

		if (!targetUrl) {
			track = null;
			errorMessage = null;
			return;
		}

		let cancelled = false;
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
			});

		return () => {
			cancelled = true;
		};
	});
</script>

{#if !rawUrl}
	<Guide />
{:else if track}
	<TrackCard {track} />
{:else if errorMessage}
	<div class="standalone-error">
		<ErrorView
			status={502}
			message={errorMessage}
			homeHref="/spotify/share"
			labels={{ genericTitle: 'Spotify Share Unavailable', backHome: 'Try another track' }}
		/>
	</div>
{/if}

<style>
	.standalone-error {
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		justify-content: center;
		min-height: 100dvh;

		:global(.dashboard) {
			margin: 0 auto;
			max-width: 54rem;
			width: 100%;
		}
	}
</style>
