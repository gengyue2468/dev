<script lang="ts">
	import { page } from '$app/state';
	import { isHttpError, resolveSpotifyTrack, type SpotifyTrack } from '#lib';
	import ErrorView from '#lib/patterns/error-view/ErrorView.svelte';
	import { theme } from '#lib/stores/theme.svelte.js';
	import { SKULLET_THEME } from '#lib/utils/motion.js';
	import { SkeletonBox, SkulletProvider } from 'skullet/svelte';
	import Guide from './Guide.mdx';
	import TrackCard from './TrackCard.svelte';

	let track = $state<SpotifyTrack | null>(null);
	let loading = $state(false);
	let errorMessage = $state<string | null>(null);

	const rawUrl = $derived.by(() => {
		const params = page.url.searchParams;
		return (
			params.get('url')?.trim() ||
			params.get('trackId')?.trim() ||
			params.get('id')?.trim() ||
			''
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

{#if !rawUrl}
	<Guide />
{:else if track}
	<TrackCard {track} />
{:else if loading}
	<SkulletProvider theme={SKULLET_THEME} mode={theme.resolved} reveal="together">
		<div class="flex min-h-dvh items-center justify-center bg-surface px-6 py-10 sm:px-8 sm:py-12">
			<div class="flex w-full max-w-[56rem] flex-col gap-8" aria-busy="true" aria-label="Loading track">
				<!-- Hero row matching TrackCard.svelte -->
				<div class="flex flex-col items-stretch gap-7 sm:flex-row sm:items-center sm:gap-10">
					<div class="aspect-square w-full shrink-0 sm:w-[clamp(14.5rem,26vw,18rem)]">
						<SkeletonBox width="100%" height="100%" radius="8px" />
					</div>

					<div
						class="flex min-w-0 flex-1 flex-col justify-between gap-4 py-1 sm:min-h-[clamp(14.5rem,26vw,18rem)]"
					>
						<SkeletonBox width="44px" height="14px" radius="4px" />

						<div class="space-y-2.5">
							<SkeletonBox width="78%" height="44px" radius="6px" />
							<SkeletonBox width="54%" height="44px" radius="6px" />
						</div>

						<div class="flex flex-col gap-4">
							<SkeletonBox width="210px" height="16px" radius="4px" />
							<div class="flex flex-wrap items-center gap-3">
								<SkeletonBox width="154px" height="38px" radius="9999px" />
								<SkeletonBox width="100px" height="38px" radius="9999px" />
							</div>
						</div>
					</div>
				</div>

				<!-- Player row matching TrackCard.svelte -->
				<div class="mx-auto flex w-full max-w-[38rem] items-center gap-3 py-1.5 sm:gap-6">
					<div class="shrink-0">
						<SkeletonBox width="56px" height="56px" radius="9999px" />
					</div>

					<div class="flex min-w-0 flex-1 items-center gap-2 sm:gap-3.5">
						<SkeletonBox width="30px" height="12px" radius="3px" />
						<div class="flex-1">
							<SkeletonBox width="100%" height="4px" radius="9999px" />
						</div>
						<SkeletonBox width="30px" height="12px" radius="3px" />
					</div>

					<div class="hidden items-center gap-2 sm:flex">
						<SkeletonBox width="16px" height="16px" radius="4px" />
						<SkeletonBox width="76px" height="4px" radius="9999px" />
					</div>
				</div>
			</div>
		</div>
	</SkulletProvider>
{:else if errorMessage}
	<div class="flex flex-1 items-center justify-center px-6">
		<ErrorView
			status={502}
			message={errorMessage}
			homeHref="/spotify/share"
			labels={{ genericTitle: 'Spotify Share Unavailable', backHome: 'Try another track' }}
		/>
	</div>
{/if}
