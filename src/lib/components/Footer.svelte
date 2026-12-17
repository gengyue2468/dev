<script lang="ts">
	import dayjs from 'dayjs';
	import utc from 'dayjs/plugin/utc';

	dayjs.extend(utc);

	let now = $state<Date | null>(null);

	const buildHkt = dayjs(__BUILD_TIME__).utcOffset(8);
	const buildYear = buildHkt.year();
	const buildLabel = buildHkt.format('D MMMM YYYY [at] h:mma [HKT]');

	const hourDeg = $derived(
		now ? ((now.getHours() % 12) + now.getMinutes() / 60) * 30 : 0
	);
	const minuteDeg = $derived(
		now ? (now.getMinutes() + now.getSeconds() / 60) * 6 : 0
	);
	const secondDeg = $derived(now ? now.getSeconds() * 6 : 0);
	const clockTitle = $derived(now ? dayjs(now).utcOffset(8).format('HH:mm:ss [HKT]') : '');

	$effect(() => {
		now = new Date();
		const timer = setInterval(() => {
			now = new Date();
		}, 1000);
		return () => clearInterval(timer);
	});
</script>

<footer class="mx-auto w-full max-w-2xl py-3 text-xs text-ink-muted">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="flex items-center gap-2">
			<a
				href="https://github.com/gengyue2468/dev"
				target="_blank"
				rel="noopener noreferrer"
				class="text-ink-muted transition-colors hover:text-ink"
			>
				GitHub
			</a>
			<span class="opacity-45" aria-hidden="true">/</span>
			<time
				datetime={__BUILD_TIME__}
				title={buildHkt.format('YYYY-MM-DD HH:mm:ss [HKT]')}
				class="font-num tabular-nums"
			>
				Site built {buildLabel}
			</time>
		</div>

		<div class="flex items-center gap-2">
			<span class="font-num tabular-nums">{now ? now.getFullYear() : buildYear}</span>
			<svg
				viewBox="0 0 24 24"
				class="size-4 shrink-0 text-ink-muted"
				role="img"
				aria-label={clockTitle ? `Current time ${clockTitle}` : 'Clock'}
			>
				{#if clockTitle}
					<title>{clockTitle}</title>
				{/if}
				<circle
					cx="12"
					cy="12"
					r="10.25"
					fill="none"
					stroke="currentColor"
					stroke-opacity="0.45"
					stroke-width="1.2"
				/>
				{#if now}
					<!-- Hour hand -->
					<line
						x1="12"
						y1="12"
						x2="12"
						y2="7.2"
						stroke="currentColor"
						stroke-width="1.6"
						stroke-linecap="round"
						transform={`rotate(${hourDeg} 12 12)`}
					/>
					<!-- Minute hand -->
					<line
						x1="12"
						y1="12"
						x2="12"
						y2="5.2"
						stroke="currentColor"
						stroke-width="1.2"
						stroke-linecap="round"
						transform={`rotate(${minuteDeg} 12 12)`}
					/>
					<!-- Second hand -->
					<line
						x1="12"
						y1="12"
						x2="12"
						y2="4.4"
						stroke="currentColor"
						stroke-opacity="0.6"
						stroke-width="0.9"
						stroke-linecap="round"
						transform={`rotate(${secondDeg} 12 12)`}
					/>
					<circle cx="12" cy="12" r="1" fill="currentColor" />
				{/if}
			</svg>
		</div>
	</div>
</footer>
