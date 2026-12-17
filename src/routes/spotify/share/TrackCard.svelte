<script lang="ts">
	import { page } from '$app/state';
	import {
		createTrackTheme,
		formatDurationMs,
		formatSeconds,
		themeToCssVars,
		type SpotifyTrack
	} from '#lib';

	let { track }: { track: SpotifyTrack } = $props();

	let copied = $state(false);

	let audioEl = $state<HTMLAudioElement | null>(null);
	let isPlaying = $state(false);
	let currentTime = $state(0);
	let previewDuration = $state(0);
	let isMuted = $state(false);
	let volume = $state(1);
	let lastVolume = $state(1);
	let playbackError = $state<string | null>(null);

	const theme = $derived(createTrackTheme(track.dominantColor));
	const themeStyle = $derived(themeToCssVars(theme));
	const artistsText = $derived(track.artists.length > 0 ? track.artists.join(', ') : '');
	const fullDurationText = $derived(formatDurationMs(track.durationMs));
	const metaItems = $derived(
		[
			artistsText ? { text: artistsText, primary: true, tabular: false } : null,
			track.releaseDate ? { text: track.releaseDate, primary: false, tabular: true } : null,
			fullDurationText ? { text: fullDurationText, primary: false, tabular: true } : null
		].filter((item): item is NonNullable<typeof item> => item !== null)
	);
	const progressPercent = $derived(
		previewDuration > 0 ? Math.min(100, (currentTime / previewDuration) * 100) : 0
	);
	const effectiveVolume = $derived(isMuted ? 0 : volume);
	const volumePercent = $derived(Math.round(effectiveVolume * 100));

	const pageTitle = $derived(artistsText ? `${track.title} — ${artistsText}` : track.title);
	const pageDescription = $derived(
		[artistsText, fullDurationText, track.releaseDate].filter(Boolean).join(' · ') ||
			'Listen on Spotify'
	);

	const CJK_CHAR_RE = /[\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]/;

	function analyzeTitleMetrics(text: string) {
		let visualLength = 0;
		let longestToken = 1;
		let currentToken = 0;

		for (const char of text) {
			if (/\s/.test(char)) {
				currentToken = 0;
				visualLength += 0.45;
			} else if (CJK_CHAR_RE.test(char)) {
				currentToken = 0;
				visualLength += 1.75;
				longestToken = Math.max(longestToken, 1.75);
			} else {
				currentToken += 1;
				visualLength += 1;
				longestToken = Math.max(longestToken, currentToken);
			}
		}

		const safeLength = Math.max(visualLength, 1);
		const targetLines = safeLength <= 14 ? 1 : safeLength <= 38 ? 2 : 2.6;
		const maxDesktopPx =
			safeLength <= 12 ? 84 : safeLength <= 22 ? 68 : safeLength <= 36 ? 50 : 38;
		const maxMobilePx = safeLength <= 12 ? 48 : safeLength <= 24 ? 38 : 30;
		const lineDivisor = Number(((safeLength * 0.64) / targetLines).toFixed(3));
		const wordDivisor = Number((longestToken * 0.64).toFixed(3));
		const compact = safeLength > 22;

		return {
			maxDesktopPx,
			maxMobilePx,
			lineDivisor,
			wordDivisor,
			compact
		};
	}

	const titleMetrics = $derived(analyzeTitleMetrics(track.title));
	const titleStyle = $derived(
		`--title-max-desktop: ${titleMetrics.maxDesktopPx}px; --title-max-mobile: ${titleMetrics.maxMobilePx}px; --title-line-div: ${titleMetrics.lineDivisor}; --title-word-div: ${titleMetrics.wordDivisor};`
	);

	$effect(() => {
		void track.trackId;
		copied = false;
		isPlaying = false;
		currentTime = 0;
		previewDuration = 0;
		playbackError = null;
	});

	$effect(() => {
		const audio = audioEl;
		if (!audio) return;

		audio.pause();
		audio.currentTime = 0;
		isPlaying = false;
		currentTime = 0;
		previewDuration = Number.isFinite(audio.duration) ? audio.duration : 0;

		return () => {
			audio.pause();
		};
	});

	async function togglePlayback() {
		if (!audioEl || !track.previewUrl) return;
		playbackError = null;

		if (isPlaying) {
			audioEl.pause();
			return;
		}

		try {
			await audioEl.play();
		} catch {
			playbackError = 'Unable to play audio preview in this browser.';
			isPlaying = false;
		}
	}

	function handleSeek(event: Event) {
		if (!audioEl) return;
		const target = event.currentTarget as HTMLInputElement;
		const nextTime = Number(target.value);
		if (Number.isFinite(nextTime)) {
			audioEl.currentTime = nextTime;
			currentTime = nextTime;
		}
	}

	function toggleMute() {
		if (!audioEl) return;
		if (isMuted || volume === 0) {
			const restored = lastVolume > 0 ? lastVolume : 0.8;
			volume = restored;
			isMuted = false;
			audioEl.volume = restored;
			audioEl.muted = false;
		} else {
			lastVolume = volume;
			isMuted = true;
			audioEl.muted = true;
		}
	}

	function handleVolume(event: Event) {
		if (!audioEl) return;
		const target = event.currentTarget as HTMLInputElement;
		const nextVolume = Number(target.value);
		if (Number.isFinite(nextVolume)) {
			volume = nextVolume;
			if (nextVolume > 0) {
				lastVolume = nextVolume;
			}
			isMuted = nextVolume === 0;
			audioEl.volume = nextVolume;
			audioEl.muted = isMuted;
		}
	}

	async function copyShareLink() {
		if (typeof navigator === 'undefined' || !navigator.clipboard) return;
		try {
			await navigator.clipboard.writeText(page.url.href);
			copied = true;
			setTimeout(() => {
				copied = false;
			}, 2000);
		} catch {
			copied = false;
		}
	}
</script>

<svelte:head>
	<title>{pageTitle}</title>
	<meta name="description" content={pageDescription} />
	<meta name="theme-color" content={theme.bg} />
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,200..800;1,200..800&display=swap"
		rel="stylesheet"
	/>
	<meta property="og:title" content={pageTitle} />
	<meta property="og:description" content={pageDescription} />
	<meta property="og:type" content="music.song" />
	{#if track.image}
		<meta property="og:image" content={track.image} />
		<meta name="twitter:card" content="summary_large_image" />
		<meta name="twitter:image" content={track.image} />
	{/if}
</svelte:head>

<div class="stage" class:is-playing={isPlaying} style={themeStyle}>
	<!-- Living album-art ambient backdrop -->
	<div class="ambient" aria-hidden="true">
		{#if track.image}
			<img src={track.image} alt="" class="ambient-art ambient-art-a" />
			<img src={track.image} alt="" class="ambient-art ambient-art-b" />
			<img src={track.image} alt="" class="ambient-art ambient-art-c" />
		{/if}
		<div class="ambient-orb"></div>
		<div class="ambient-scrim"></div>
		<div class="ambient-grain"></div>
	</div>

	<main class="shell">
		<section class="hero-row">
			<div class="cover-frame">
				<img
					src={track.image}
					alt={`${track.title} album cover`}
					width="640"
					height="640"
					decoding="async"
					fetchpriority="high"
					class="cover-image"
				/>
			</div>

			<div class="headline-group">
				<span class="track-kind">Track</span>

				<h1 class="title" class:title-compact={titleMetrics.compact} style={titleStyle}>
					{track.title}
				</h1>

				<div class="meta-footer">
					{#if metaItems.length > 0}
						<p class="meta-line">
							{#each metaItems as item, index (index)}
								{#if index > 0} <span class="sep" aria-hidden="true">/</span> {/if}<span
									class:meta-primary={item.primary}
									class:meta-nowrap={!item.primary}
									class:tabular-nums={item.tabular}>{item.text}</span
								>
							{/each}
						</p>
					{/if}

					<div class="actions">
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
						<a
							href={track.url}
							target="_blank"
							rel="external noopener noreferrer"
							class="btn-primary"
						>
							<svg class="h-4 w-4" viewBox="0 0 1024 1024" aria-hidden="true">
								<path d="M0 0h1024v1024H0z" fill="none" />
								<path
									fill="currentColor"
									fill-rule="evenodd"
									d="M721.417 695.167q0-18.667-17.5-29.75q-112.584-67.084-260.75-67.084q-77.584 0-167.417 19.834q-24.5 5.25-24.5 30.333q0 11.667 7.875 20.125t20.708 8.458q2.918 0 21.584-4.666q77-15.75 141.75-15.75q131.833 0 231.583 60.083q11.084 6.417 19.25 6.417q11.084 0 19.25-7.875t8.167-20.125m56-125.417q0-23.334-20.417-35.583q-138.25-82.25-319.667-82.25q-89.25 0-176.75 24.5q-28 7.583-28 37.333q0 14.583 10.209 24.792q10.209 10.208 24.791 10.208q4.084 0 21.584-4.667q71.167-19.25 146.416-19.25q162.75 0 284.667 72.334q14 7.583 22.167 7.583q14.583 0 24.791-10.208t10.209-24.792m63-144.667q0-27.416-23.334-40.833q-73.5-42.584-170.916-64.458q-97.418-21.875-200.084-21.875q-118.999 0-212.333 27.416q-13.416 4.084-22.458 14.875T202.25 368.5q0 18.084 11.958 30.333q11.959 12.25 30.042 12.25q6.417 0 23.333-4.666q77.584-21.584 179.084-21.584q92.75 0 180.541 19.834Q715 424.5 775.083 460.083q12.25 7 23.334 7q16.916 0 29.458-11.958t12.542-30.042M960 512q0 121.917-60.083 224.875q-60.084 102.958-163.042 163.042Q633.917 960 512 960t-224.875-60.083t-163.042-163.042Q64 633.917 64 512t60.083-224.875q60.084-102.958 163.042-163.042Q390.083 64 512 64t224.875 60.083q102.958 60.084 163.042 163.042Q960 390.083 960 512"
								/>
							</svg>
							<span>Open in Spotify</span>
						</a>

						<button type="button" onclick={copyShareLink} class="btn-secondary">
							{copied ? 'Copied' : 'Copy link'}
						</button>
					</div>
				</div>
			</div>
		</section>

		{#if track.previewUrl}
			<section class="player" aria-label="Audio preview player">
				<audio
					bind:this={audioEl}
					src={track.previewUrl}
					preload="metadata"
					onplay={() => {
						isPlaying = true;
					}}
					onpause={() => {
						isPlaying = false;
					}}
					onended={() => {
						isPlaying = false;
						currentTime = 0;
					}}
					onloadedmetadata={(event) => {
						const el = event.currentTarget;
						previewDuration = Number.isFinite(el.duration) ? el.duration : 0;
					}}
					ontimeupdate={(event) => {
						currentTime = event.currentTarget.currentTime;
					}}
				></audio>

				<div class="player-row">
					<button
						type="button"
						onclick={togglePlayback}
						aria-label={isPlaying ? 'Pause audio preview' : 'Play audio preview'}
						class="play-btn"
					>
						{#if isPlaying}
							<svg class="h-5 w-5" viewBox="0 0 16 16" aria-hidden="true">
								<path d="M0 0h16v16H0z" fill="none" />
								<path
									fill="currentColor"
									d="M5 1a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1zm8 0a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1z"
								/>
							</svg>
						{:else}
							<svg class="play-icon h-5 w-5" viewBox="0 0 16 16" aria-hidden="true">
								<path d="M0 0h16v16H0z" fill="none" />
								<path
									fill="currentColor"
									d="M3 2.803a1 1 0 0 1 1.5-.865l9 5.195a1 1 0 0 1 0 1.733l-9 5.196a1 1 0 0 1-1.5-.866z"
								/>
							</svg>
						{/if}
					</button>

					<div class="timeline" class:playing={isPlaying}>
						<span class="time-label time-current tabular-nums">{formatSeconds(currentTime)}</span>

						<div class="slider-wrap" style:--progress={`${progressPercent}%`}>
							<div class="slider-rail" aria-hidden="true">
								<div class="slider-fill"></div>
							</div>
							<input
								type="range"
								min="0"
								max={previewDuration || 30}
								step="0.05"
								value={currentTime}
								oninput={handleSeek}
								aria-label="Seek preview playback"
								class="slider-input"
							/>
						</div>

						<span class="time-label time-total tabular-nums">
							{previewDuration > 0 ? formatSeconds(previewDuration) : '0:30'}
						</span>
					</div>

					<div class="volume-group">
						<button
							type="button"
							onclick={toggleMute}
							aria-label={isMuted ? 'Unmute preview' : 'Mute preview'}
							class="mute-btn"
						>
							{#if isMuted || volume === 0}
								<svg
									class="h-4 w-4"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									stroke-width="2"
									stroke-linecap="round"
									stroke-linejoin="round"
									aria-hidden="true"
								>
									<path d="M11 5 6 9H2v6h4l5 4V5Z" />
									<path d="m22 9-6 6" />
									<path d="m16 9 6 6" />
								</svg>
							{:else if volume < 0.5}
								<svg
									class="h-4 w-4"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									stroke-width="2"
									stroke-linecap="round"
									stroke-linejoin="round"
									aria-hidden="true"
								>
									<path d="M11 5 6 9H2v6h4l5 4V5Z" />
									<path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
								</svg>
							{:else}
								<svg
									class="h-4 w-4"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									stroke-width="2"
									stroke-linecap="round"
									stroke-linejoin="round"
									aria-hidden="true"
								>
									<path d="M11 5 6 9H2v6h4l5 4V5Z" />
									<path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
									<path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
								</svg>
							{/if}
						</button>

						<div class="slider-wrap volume-slider" style:--progress={`${volumePercent}%`}>
							<div class="slider-rail" aria-hidden="true">
								<div class="slider-fill"></div>
							</div>
							<input
								type="range"
								min="0"
								max="1"
								step="0.01"
								value={effectiveVolume}
								oninput={handleVolume}
								aria-label="Preview volume"
								class="slider-input"
							/>
						</div>
					</div>
				</div>

				{#if playbackError}
					<p class="player-error">{playbackError}</p>
				{/if}
			</section>
		{:else}
			<p class="player-empty">Preview unavailable</p>
		{/if}
	</main>
</div>

<style>
	@font-face {
		font-family: 'Plus Jakarta Sans Fallback';
		src: local('Arial'), local('Segoe UI');
		size-adjust: 104%;
		ascent-override: 95%;
		descent-override: 25%;
		line-gap-override: 0%;
	}

	.stage {
		position: relative;
		display: flex;
		min-height: 100dvh;
		align-items: center;
		justify-content: center;
		overflow: hidden;
		padding: 2.5rem 1.5rem;
		background-color: var(--bg);
		color: var(--fg);
		font-family:
			'Plus Jakarta Sans', 'Plus Jakarta Sans Fallback', ui-sans-serif, system-ui, sans-serif,
			'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Noto Color Emoji';
		font-weight: 600;
	}

	.ambient {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
		opacity: 0.65;
		transition: opacity 700ms ease;
	}

	.stage.is-playing .ambient {
		opacity: 0.82;
	}

	.ambient-art {
		position: absolute;
		object-fit: cover;
		border-radius: 50%;
		will-change: transform;
	}

	/* Top-left soft highlight layer */
	.ambient-art-a {
		top: -20vmax;
		left: -14vmax;
		width: 74vmax;
		height: 74vmax;
		filter: blur(76px) saturate(1.28);
		opacity: 0.19;
		animation: orbit-a 16s linear infinite;
	}

	/* Bottom-right deep counter-orbit layer */
	.ambient-art-b {
		right: -16vmax;
		bottom: -22vmax;
		width: 72vmax;
		height: 72vmax;
		filter: blur(82px) saturate(1.22) hue-rotate(-14deg);
		opacity: 0.17;
		animation: orbit-b 21s linear infinite;
	}

	/* Center-left subtle anchor glow behind the album cover */
	.ambient-art-c {
		top: 50%;
		left: 34%;
		width: 46vmax;
		height: 46vmax;
		filter: blur(66px) saturate(1.22);
		opacity: 0.18;
		transform: translate(-50%, -50%);
		animation: pulse-anchor 9s ease-in-out infinite alternate;
	}

	.ambient-orb {
		position: absolute;
		inset: -12%;
		background:
			radial-gradient(
				ellipse 58% 52% at 34% 44%,
				var(--glow) 0%,
				var(--glow-secondary) 46%,
				transparent 76%
			),
			radial-gradient(
				ellipse 48% 44% at 72% 62%,
				var(--glow-secondary) 0%,
				transparent 70%
			);
		opacity: 0.52;
		transition:
			opacity 800ms ease,
			transform 900ms cubic-bezier(0.22, 1, 0.36, 1);
		animation: breathe 11s ease-in-out infinite alternate;
	}

	.stage.is-playing .ambient-orb {
		opacity: 0.68;
	}

	.ambient-scrim {
		position: absolute;
		inset: 0;
		background: radial-gradient(
			ellipse 88% 82% at 40% 44%,
			color-mix(in oklch, var(--bg) 56%, transparent) 0%,
			color-mix(in oklch, var(--bg) 86%, transparent) 78%,
			color-mix(in oklch, var(--bg) 94%, transparent) 100%
		);
		backdrop-filter: blur(44px) saturate(1.1);
		-webkit-backdrop-filter: blur(44px) saturate(1.1);
	}

	/* Ultra-fine analog film grain to eliminate dark gradient banding */
	.ambient-grain {
		position: absolute;
		inset: 0;
		opacity: 0.038;
		mix-blend-mode: overlay;
		background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
		background-size: 140px 140px;
	}

	@keyframes orbit-a {
		0% {
			transform: translate3d(0, 0, 0) scale(1) rotate(0deg);
		}
		33% {
			transform: translate3d(14vmax, 7vmax, 0) scale(1.16) rotate(120deg);
		}
		66% {
			transform: translate3d(4vmax, 14vmax, 0) scale(0.9) rotate(240deg);
		}
		100% {
			transform: translate3d(0, 0, 0) scale(1) rotate(360deg);
		}
	}

	@keyframes orbit-b {
		0% {
			transform: translate3d(0, 0, 0) scale(1.06) rotate(0deg);
		}
		33% {
			transform: translate3d(-13vmax, -8vmax, 0) scale(0.88) rotate(-120deg);
		}
		66% {
			transform: translate3d(-5vmax, -14vmax, 0) scale(1.16) rotate(-240deg);
		}
		100% {
			transform: translate3d(0, 0, 0) scale(1.06) rotate(-360deg);
		}
	}

	@keyframes pulse-anchor {
		0% {
			transform: translate(-54%, -48%) scale(0.92);
		}
		100% {
			transform: translate(-44%, -54%) scale(1.18);
		}
	}

	@keyframes breathe {
		0% {
			transform: translate3d(-2%, -1%, 0) scale(0.98);
		}
		100% {
			transform: translate3d(3%, 2%, 0) scale(1.09);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.ambient-art-a,
		.ambient-art-b,
		.ambient-art-c,
		.ambient-orb {
			animation: none;
		}
	}

	@media (min-width: 640px) {
		.stage {
			padding: 3rem 2rem;
		}
	}

	.stage::selection,
	.stage ::selection {
		background-color: var(--accent);
		color: var(--on-accent);
	}

	.shell {
		position: relative;
		z-index: 1;
		width: 100%;
		max-width: 56rem;
		display: flex;
		flex-direction: column;
		gap: 2rem;
	}

	.sep {
		margin: 0 0.25em;
		opacity: 0.45;
	}

	.hero-row {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 1.75rem;
	}

	.cover-frame {
		position: relative;
		width: 100%;
		height: auto;
		flex-shrink: 0;
		aspect-ratio: 1 / 1;
		border-radius: 0.5rem;
		overflow: hidden;
		border: 1px solid var(--border);
		background-color: var(--surface-muted);
		box-shadow: var(--cover-shadow);
	}

	.headline-group {
		container-type: inline-size;
		display: flex;
		width: 100%;
		min-width: 0;
		flex: 1;
		flex-direction: column;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.25rem 0;
	}

	@media (min-width: 640px) {
		.hero-row {
			flex-direction: row;
			align-items: center;
			gap: 2.5rem;
		}

		.cover-frame {
			width: clamp(14.5rem, 26vw, 18rem);
		}

		.headline-group {
			width: auto;
			min-height: clamp(14.5rem, 26vw, 18rem);
		}
	}

	.cover-image {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.track-kind {
		font-size: 0.875rem;
		font-weight: 700;
		line-height: 1.2;
		color: var(--fg);
	}

	.title {
		margin: 0;
		font-size: clamp(
			1.25rem,
			min(calc(100cqi / var(--title-word-div)), calc(100cqi / var(--title-line-div))),
			var(--title-max-mobile)
		);
		font-weight: 800;
		line-height: 1.04;
		letter-spacing: -0.04em;
		color: var(--fg);
		overflow-wrap: break-word;
		text-wrap: balance;
	}

	.title.title-compact {
		line-height: 1.14;
		letter-spacing: -0.025em;
	}

	@media (min-width: 640px) {
		.title {
			font-size: clamp(
				1.5rem,
				min(calc(100cqi / var(--title-word-div)), calc(100cqi / var(--title-line-div))),
				var(--title-max-desktop)
			);
		}
	}

	.meta-footer {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.meta-line {
		margin: 0;
		font-size: 0.9375rem;
		font-weight: 600;
		line-height: 1.45;
		color: var(--fg-secondary);
	}

	.meta-primary {
		font-weight: 700;
		color: var(--fg);
	}

	.meta-nowrap {
		white-space: nowrap;
	}

	.player {
		display: flex;
		width: 100%;
		max-width: 38rem;
		margin: 0 auto;
		flex-direction: column;
		gap: 0.5rem;
		padding: 0.375rem 0;
	}

	.player-row {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}

	@media (min-width: 640px) {
		.player-row {
			gap: 1.5rem;
		}
	}

	.play-btn {
		display: inline-flex;
		width: 3.5rem;
		height: 3.5rem;
		flex-shrink: 0;
		align-items: center;
		justify-content: center;
		border: 0;
		border-radius: 9999px;
		background-color: var(--accent);
		color: var(--on-accent);
		cursor: pointer;
		transition: background-color 150ms ease;
	}

	.play-btn:hover {
		background-color: var(--accent-hover);
	}

	.play-btn:focus-visible {
		outline: 2px solid color-mix(in oklch, var(--accent) 75%, transparent);
		outline-offset: 3px;
	}

	.play-icon {
		transform: translateX(1px);
	}

	.timeline {
		display: flex;
		min-width: 0;
		flex: 1;
		align-items: center;
		gap: 0.5rem;
	}

	@media (min-width: 640px) {
		.timeline {
			gap: 0.875rem;
		}
	}

	.time-label {
		flex-shrink: 0;
		min-width: 1.95rem;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--fg-muted);
	}

	.time-current {
		text-align: right;
	}

	.time-total {
		text-align: left;
	}

	.slider-wrap {
		position: relative;
		display: flex;
		height: 1.25rem;
		flex: 1;
		align-items: center;
	}

	.slider-rail {
		position: relative;
		width: 100%;
		height: 4px;
		overflow: hidden;
		border-radius: 9999px;
		background-color: var(--border-strong);
	}

	.slider-fill {
		width: var(--progress);
		height: 100%;
		border-radius: 9999px;
		background-color: var(--fg);
		transition: background-color 140ms ease;
	}

	.timeline.playing .slider-fill,
	.slider-wrap:hover .slider-fill,
	.slider-wrap:focus-within .slider-fill {
		background-color: var(--accent);
	}

	.slider-input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		-webkit-appearance: none;
		appearance: none;
		background: transparent;
		cursor: pointer;
	}

	.slider-input::-webkit-slider-runnable-track {
		height: 4px;
		background: transparent;
	}

	.slider-input::-moz-range-track {
		height: 4px;
		background: transparent;
	}

	.slider-input::-webkit-slider-thumb {
		-webkit-appearance: none;
		appearance: none;
		width: 12px;
		height: 12px;
		margin-top: -4px;
		border: 0;
		border-radius: 9999px;
		background: var(--fg);
		box-shadow: 0 2px 6px var(--shadow);
		opacity: 0;
		transform: scale(0.7);
		transition:
			opacity 140ms ease,
			transform 140ms ease;
	}

	.slider-input::-moz-range-thumb {
		width: 12px;
		height: 12px;
		border: 0;
		border-radius: 9999px;
		background: var(--fg);
		box-shadow: 0 2px 6px var(--shadow);
		opacity: 0;
		transform: scale(0.7);
		transition:
			opacity 140ms ease,
			transform 140ms ease;
	}

	.slider-wrap:hover .slider-input::-webkit-slider-thumb,
	.slider-input:focus-visible::-webkit-slider-thumb {
		opacity: 1;
		transform: scale(1);
	}

	.slider-wrap:hover .slider-input::-moz-range-thumb,
	.slider-input:focus-visible::-moz-range-thumb {
		opacity: 1;
		transform: scale(1);
	}

	.volume-group {
		display: inline-flex;
		flex-shrink: 0;
		align-items: center;
		gap: 0.5rem;
	}

	.volume-slider {
		display: none;
		width: 4.75rem;
		flex: none;
	}

	@media (min-width: 540px) {
		.volume-slider {
			display: flex;
		}
	}

	.mute-btn {
		display: inline-flex;
		width: 1.875rem;
		height: 1.875rem;
		align-items: center;
		justify-content: center;
		border: 0;
		border-radius: 9999px;
		background: transparent;
		color: var(--fg-muted);
		cursor: pointer;
		transition:
			background-color 150ms ease,
			color 150ms ease;
	}

	.mute-btn:hover {
		background-color: color-mix(in oklch, var(--fg) 10%, transparent);
		color: var(--fg);
	}

	.mute-btn:focus-visible {
		outline: 2px solid color-mix(in oklch, var(--fg) 45%, transparent);
		outline-offset: 1px;
	}

	.player-error,
	.player-empty {
		margin: 0;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--fg-muted);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
	}

	.btn-primary,
	.btn-secondary {
		display: inline-flex;
		height: 2.375rem;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		padding: 0 1.125rem;
		border-radius: 9999px;
		font-size: 0.875rem;
		line-height: 1;
		white-space: nowrap;
		text-decoration: none;
		cursor: pointer;
		transition:
			background-color 150ms ease,
			border-color 150ms ease,
			color 150ms ease;
	}

	.btn-primary:focus-visible,
	.btn-secondary:focus-visible {
		outline: 2px solid color-mix(in oklch, var(--accent) 70%, transparent);
		outline-offset: 2px;
	}

	.btn-primary {
		border: 1px solid transparent;
		background-color: var(--accent);
		color: var(--on-accent);
		font-weight: 700;
	}

	.btn-primary:hover {
		background-color: var(--accent-hover);
	}

	.btn-secondary {
		min-width: 6.25rem;
		border: 1px solid color-mix(in oklch, var(--fg) 14%, transparent);
		background-color: color-mix(in oklch, var(--fg) 6%, transparent);
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
		color: var(--fg-secondary);
		font-weight: 600;
	}

	.btn-secondary:hover {
		border-color: color-mix(in oklch, var(--fg) 24%, transparent);
		background-color: color-mix(in oklch, var(--fg) 14%, transparent);
		color: var(--fg);
	}
</style>
