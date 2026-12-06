<script lang="ts">
	import '@fontsource/barlow/400.css';
	import '@fontsource/barlow/500.css';
	import '@fontsource/barlow/600.css';
	import {
		fetchCloudflareClientInfo,
		MIB,
		runSpeedTest,
		speedtestCooldownMs,
		type ClientInfo,
		type PhaseEndReason,
		type SpeedtestPhase,
		type SpeedtestUpdate
	} from '#lib';

	interface ChartGeometry {
		line: string;
		area: string;
		endX: number | null;
		endY: number | null;
		p95Y: number | null;
	}

	interface DirectionState {
		active: boolean;
		rate: number | null;
		p50: number | null;
		p95: number | null;
		bytes: number;
		loadedLatency: number | null;
		note: string;
		chart: ChartGeometry;
	}

	function emptyChart(): ChartGeometry {
		return { line: '', area: '', endX: null, endY: null, p95Y: null };
	}

	function initialDirection(): DirectionState {
		return {
			active: false,
			rate: null,
			p50: null,
			p95: null,
			bytes: 0,
			loadedLatency: null,
			note: '',
			chart: emptyChart()
		};
	}

	let streams = $state<1 | 4>(4);
	let running = $state(false);
	let status = $state('');
	let statusTitle = $state('');
	let isError = $state(false);
	let hideDetails = $state(false);

	let latency = $state<number | null>(null);
	let jitterVal = $state<number | null>(null);
	let edge = $state('');

	let clientLoading = $state(true);
	let clientIp = $state('');
	let clientLocation = $state('');
	let clientProvider = $state('');

	let download = $state<DirectionState>(initialDirection());
	let upload = $state<DirectionState>(initialDirection());

	let testController: AbortController | null = null;
	let currentPhase: SpeedtestPhase | null = null;
	let trends: Record<'download' | 'upload', number[]> = { download: [], upload: [] };

	function format(value: number | null | undefined): string {
		return typeof value === 'number' && Number.isFinite(value)
			? value.toLocaleString(undefined, { maximumFractionDigits: 1 })
			: '—';
	}

	function formatBytes(bytes: number): { value: string; unit: string } {
		if (!bytes || !Number.isFinite(bytes)) return { value: '0', unit: 'B' };
		if (bytes < 1024) return { value: String(Math.round(bytes)), unit: 'B' };
		if (bytes < MIB) return { value: (bytes / 1024).toFixed(1), unit: 'KiB' };
		return { value: (bytes / MIB).toFixed(1), unit: 'MiB' };
	}

	function countryName(code: string): string {
		if (!code) return '';
		try {
			return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) || code;
		} catch {
			return code;
		}
	}

	function applyClientInfo(info: ClientInfo) {
		if (info.colo) edge = info.colo;
		if (info.ip) clientIp = info.ip;
		const location = [info.city, countryName(info.country)].filter(Boolean).join(', ');
		if (location) clientLocation = location;
		if (info.provider) clientProvider = info.provider;
	}

	function reasonText(reason: PhaseEndReason | null | undefined): string {
		if (reason === 'stable') return 'settled';
		if (reason === 'time') return 'time limit';
		if (reason === 'limit') return 'data cap';
		if (reason === 'interrupted') return 'interrupted';
		return 'done';
	}

	function buildChart(values: number[], p95: number | null): ChartGeometry {
		if (!values.length) return emptyChart();
		const maxVal = Math.max(1, ...values, p95 ?? 0) * 1.12;
		// Progressive full-width X scale: identical during sampling and on final frame (no end-of-phase jump)
		const denominator = Math.max(8, values.length - 1);
		const mapY = (v: number) => Number((70 - (v / maxVal) * 58).toFixed(1));
		const pts = values.map((v, i) => ({
			x: Number(((i / denominator) * 300).toFixed(1)),
			y: mapY(v)
		}));
		const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ');
		const last = pts[pts.length - 1];
		const area = `${line} L${last.x} 72 L0 72 Z`;
		const p95Y = p95 !== null && p95 > 0 ? mapY(p95) : null;
		return { line, area, endX: last.x, endY: last.y, p95Y };
	}

	function stopTest(message: string) {
		if (!testController) return;
		testController.abort();
		testController = null;
		running = false;
		status = message;
		statusTitle = '';
		isError = false;
		if (download.active) {
			download.active = false;
			download.note = 'Stopped';
		}
		if (upload.active) {
			upload.active = false;
			upload.note = 'Stopped';
		}
	}

	function handleUpdate(update: SpeedtestUpdate) {
		if (update.server) edge = update.server;

		if (update.retrying) {
			status = `Rate limited / retry in ${Math.ceil(update.retryMs / 1000)}s`;
			currentPhase = null;
			return;
		}

		if (currentPhase !== update.phase) {
			currentPhase = update.phase;
			const captions: Record<SpeedtestPhase, string> = {
				latency: 'Measuring latency…',
				download: 'Testing download…',
				upload: 'Testing upload…'
			};
			status = captions[update.phase];
		}

		if (update.phase === 'latency') {
			latency = update.latency;
			jitterVal = update.jitter;
			return;
		}

		if (update.degraded && !update.final) {
			const label = update.phase === 'download' ? 'Download' : 'Upload';
			status = `${label} / ${update.streams} stream${update.streams === 1 ? '' : 's'}`;
		}

		const target = update.phase === 'download' ? download : upload;
		if (update.elapsed === 0 && !update.final) {
			trends[update.phase] = [];
		}

		target.active = !update.final;
		target.rate = update.rate;
		target.p50 = update.p50 ?? null;
		target.p95 = update.p95 ?? null;
		target.loadedLatency = update.loadedLatency ?? null;
		target.bytes = update.bytes;

		const duration = `${format(update.elapsed)}s`;
		target.note = update.final
			? `${reasonText(update.reason)} / ${duration}`
			: update.elapsed < 1.5
				? `warming up / ${duration}`
				: duration;

		const plotValue = update.instantRate ?? update.rate;
		if (typeof plotValue === 'number' && Number.isFinite(plotValue)) {
			const values = trends[update.phase];
			values.push(plotValue);
			target.chart = buildChart(values, target.p95);
		}
	}

	async function startTest() {
		if (testController) {
			stopTest('Stopped');
			return;
		}

		const cooldown = speedtestCooldownMs();
		if (cooldown) {
			status = `Retry in ${Math.ceil(cooldown / 1000)}s`;
			statusTitle = '';
			isError = true;
			return;
		}

		if (
			typeof ReadableStream === 'undefined' ||
			typeof AbortController === 'undefined' ||
			!globalThis.crypto?.getRandomValues
		) {
			status = 'Browser unsupported';
			statusTitle = '';
			isError = true;
			return;
		}

		const controller = new AbortController();
		testController = controller;
		currentPhase = null;
		trends = { download: [], upload: [] };
		running = true;
		isError = false;
		statusTitle = '';
		status = 'Starting…';
		latency = null;
		jitterVal = null;

		download = initialDirection();
		upload = initialDirection();

		try {
			const result = await runSpeedTest({
				streams,
				signal: controller.signal,
				onUpdate: (update) => {
					if (testController === controller) handleUpdate(update);
				}
			});
			if (testController !== controller) return;
			status =
				result.download.reason === 'interrupted' || result.upload.reason === 'interrupted'
					? 'Incomplete'
					: result.download.degraded || result.upload.degraded
						? 'Complete / reduced streams'
						: 'Complete';
		} catch (err) {
			if (testController !== controller || controller.signal.aborted) return;
			const error = err as Error & { httpStatus?: number };
			const detail = error instanceof Error ? error.message : 'Test failed.';
			const phase = /^(Download|Upload)\b/.exec(detail)?.[1];
			const message = error.httpStatus
				? `HTTP ${error.httpStatus}`
				: /timeout|timed out|stalled/i.test(detail)
					? 'Timed out'
					: /network|cors|fetch/i.test(detail)
						? 'Connection failed'
						: /payload|safety limit/i.test(detail)
							? 'Data limit reached'
							: /cooldown/i.test(detail)
								? 'Wait before retrying'
								: /no .*data/i.test(detail)
									? 'No data'
									: 'Test failed';
			status = phase ? `${phase} / ${message}` : message;
			statusTitle = detail;
			isError = true;
			if (download.active) download.note = 'Incomplete';
			if (upload.active) upload.note = 'Incomplete';
		} finally {
			if (testController === controller) {
				testController = null;
				running = false;
				download.active = false;
				upload.active = false;
			}
		}
	}

	$effect(() => {
		const infoController = new AbortController();
		clientLoading = true;

		void fetchCloudflareClientInfo({
			signal: infoController.signal,
			onPartial: (partial) => {
				applyClientInfo(partial);
			}
		})
			.then((info) => {
				if (!infoController.signal.aborted) applyClientInfo(info);
			})
			.catch(() => {
				// Optional lookup; must not affect testing.
			})
			.finally(() => {
				if (!infoController.signal.aborted) clientLoading = false;
			});

		const onVisibility = () => {
			if (document.visibilityState === 'hidden') stopTest('Paused');
		};
		const onPageHide = () => stopTest('Stopped');

		document.addEventListener('visibilitychange', onVisibility);
		window.addEventListener('pagehide', onPageHide);

		return () => {
			infoController.abort();
			stopTest('Stopped');
			document.removeEventListener('visibilitychange', onVisibility);
			window.removeEventListener('pagehide', onPageHide);
		};
	});

	const dlBytes = $derived(formatBytes(download.bytes));
	const ulBytes = $derived(formatBytes(upload.bytes));
</script>

<div class="my-8 space-y-2.5">
	<!-- Row 1: Start / Connections / Latency / Jitter -->
	<div class="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
		<!-- Start / Stop primary tile -->
		<button
			type="button"
			onclick={startTest}
			class="flex min-h-[72px] cursor-pointer items-center justify-center gap-2 rounded-none px-3.5 text-sm font-medium transition-opacity hover:opacity-88 {running
				? 'border border-line-strong bg-surface-tertiary text-ink'
				: 'bg-ink text-ink-inverse'}"
		>
			{#if running}
				<span class="size-2 bg-current" aria-hidden="true"></span>
				<span>Stop test</span>
			{:else}
				<svg class="size-3" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
					<path d="M4 2.5v11l9.5-5.5L4 2.5z" />
				</svg>
				<span>Start test</span>
			{/if}
		</button>

		<!-- Connections toggle tile -->
		<div
			class="flex min-h-[72px] flex-col justify-between rounded-none border border-line-subtle bg-surface-secondary px-3.5 py-2.5"
		>
			<span class="text-xs text-ink-muted">Connections</span>
			<div class="flex items-center gap-2 text-xs">
				<span class={streams === 4 ? 'font-medium text-ink' : 'text-ink-muted'}>Multi</span>
				<button
					type="button"
					role="switch"
					disabled={running}
					aria-checked={streams === 1}
					aria-label="Toggle between Multi and Single stream"
					onclick={() => (streams = streams === 4 ? 1 : 4)}
					class="relative inline-flex h-4 w-8 shrink-0 cursor-pointer items-center rounded-none border border-line bg-surface-tertiary disabled:cursor-not-allowed disabled:opacity-45"
				>
					<span
						class="inline-block size-2.5 rounded-none bg-ink transition-transform duration-150 {streams ===
						1
							? 'translate-x-[17px]'
							: 'translate-x-[2px]'}"
					></span>
				</button>
				<span class={streams === 1 ? 'font-medium text-ink' : 'text-ink-muted'}>Single</span>
			</div>
		</div>

		<!-- Latency tile -->
		<div
			class="flex min-h-[72px] flex-col justify-between rounded-none border border-line-subtle bg-surface-secondary px-3.5 py-2.5"
		>
			<span class="text-xs text-ink-muted">Latency</span>
			<p class="flex items-baseline gap-1 text-ink">
				<span class="num text-xl leading-none font-medium">{format(latency)}</span>
				<span class="text-xs text-ink-muted">ms</span>
			</p>
		</div>

		<!-- Jitter tile -->
		<div
			class="flex min-h-[72px] flex-col justify-between rounded-none border border-line-subtle bg-surface-secondary px-3.5 py-2.5"
		>
			<span class="text-xs text-ink-muted">Jitter</span>
			<p class="flex items-baseline gap-1 text-ink">
				<span class="num text-xl leading-none font-medium">{format(jitterVal)}</span>
				<span class="text-xs text-ink-muted">ms</span>
			</p>
		</div>
	</div>

	<!-- Row 2: Download & Upload hero cards -->
	<div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
		{#each [{ key: 'download', title: 'Download', arrow: '↓', gradId: 'speed-grad-dl', state: download }, { key: 'upload', title: 'Upload', arrow: '↑', gradId: 'speed-grad-ul', state: upload }] as dir (dir.key)}
			<section
				class="flex min-h-[212px] flex-col justify-between rounded-none border border-line-subtle bg-surface-secondary p-4"
			>
				<div>
					<div class="flex items-center justify-between text-xs">
						<span class="inline-flex items-center gap-1.5 text-ink-secondary">
							<span class="text-ink-muted" aria-hidden="true">{dir.arrow}</span>
							<span>{dir.title}</span>
						</span>
						{#if dir.state.note}
							<span class="num text-[11px] text-ink-muted">{dir.state.note}</span>
						{/if}
					</div>

					<p class="mt-3.5 flex items-baseline gap-1.5 text-ink">
						<span class="num text-5xl leading-none font-medium tracking-[-0.03em]">
							{format(dir.state.rate)}
						</span>
						<span class="text-sm text-ink-muted">Mbps</span>
					</p>

					{#if dir.state.p50 !== null || dir.state.p95 !== null}
						<p class="num mt-1.5 text-[11px] text-ink-muted">
							P50 {format(dir.state.p50)} / P95 {format(dir.state.p95)}
						</p>
					{/if}
				</div>

				<div class="relative mt-4 h-16 w-full">
					<svg
						viewBox="0 0 300 72"
						preserveAspectRatio="none"
						role="img"
						aria-label={`${dir.title} speed over time`}
						class="h-full w-full overflow-visible"
					>
						<defs>
							<linearGradient id={dir.gradId} x1="0" y1="0" x2="0" y2="1">
								<stop offset="0%" stop-color="var(--text-primary)" stop-opacity="0.14" />
								<stop offset="100%" stop-color="var(--text-primary)" stop-opacity="0" />
							</linearGradient>
						</defs>

						{#if dir.state.chart.p95Y !== null}
							<line
								x1="0"
								y1={dir.state.chart.p95Y}
								x2="300"
								y2={dir.state.chart.p95Y}
								stroke="var(--border-strong)"
								stroke-dasharray="2 3"
								stroke-width="1"
							/>
						{/if}

						{#if dir.state.chart.area}
							<path d={dir.state.chart.area} fill={`url(#${dir.gradId})`} />
						{/if}

						{#if dir.state.chart.line}
							<path
								d={dir.state.chart.line}
								stroke={dir.state.active ? 'var(--text-primary)' : 'var(--text-secondary)'}
								stroke-width="1.5"
								stroke-linejoin="round"
								fill="none"
							/>
						{/if}

						{#if dir.state.active && dir.state.chart.endX !== null && dir.state.chart.endY !== null}
							<circle
								cx={dir.state.chart.endX}
								cy={dir.state.chart.endY}
								r="2.5"
								fill="var(--text-primary)"
							/>
						{/if}
					</svg>

					{#if dir.state.chart.p95Y !== null && dir.state.p95 !== null}
						<span
							class="num pointer-events-none absolute right-0 -translate-y-full pb-0.5 text-[10px] leading-none text-ink-muted"
							style="top: {(dir.state.chart.p95Y / 72) * 100}%;"
						>
							P95 {format(dir.state.p95)}
						</span>
					{/if}
				</div>
			</section>
		{/each}
	</div>

	<!-- Row 3: Loaded latency & transferred data -->
	<div class="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
		<div class="rounded-none border border-line-subtle bg-surface-secondary px-3.5 py-2.5">
			<span class="block text-xs text-ink-muted">Download latency</span>
			<p class="mt-1.5 flex items-baseline gap-1 text-ink">
				<span class="num text-lg leading-none font-medium">{format(download.loadedLatency)}</span>
				<span class="text-xs text-ink-muted">ms</span>
			</p>
		</div>

		<div class="rounded-none border border-line-subtle bg-surface-secondary px-3.5 py-2.5">
			<span class="block text-xs text-ink-muted">Downloaded</span>
			<p class="mt-1.5 flex items-baseline gap-1 text-ink">
				<span class="num text-lg leading-none font-medium">{dlBytes.value}</span>
				<span class="text-xs text-ink-muted">{dlBytes.unit}</span>
			</p>
		</div>

		<div class="rounded-none border border-line-subtle bg-surface-secondary px-3.5 py-2.5">
			<span class="block text-xs text-ink-muted">Upload latency</span>
			<p class="mt-1.5 flex items-baseline gap-1 text-ink">
				<span class="num text-lg leading-none font-medium">{format(upload.loadedLatency)}</span>
				<span class="text-xs text-ink-muted">ms</span>
			</p>
		</div>

		<div class="rounded-none border border-line-subtle bg-surface-secondary px-3.5 py-2.5">
			<span class="block text-xs text-ink-muted">Uploaded</span>
			<p class="mt-1.5 flex items-baseline gap-1 text-ink">
				<span class="num text-lg leading-none font-medium">{ulBytes.value}</span>
				<span class="text-xs text-ink-muted">{ulBytes.unit}</span>
			</p>
		</div>
	</div>

	<!-- Row 4: Client info card -->
	<div class="rounded-none border border-line-subtle bg-surface-secondary p-4">
		<dl class="grid grid-cols-1 gap-4 sm:grid-cols-3">
			<div class="min-w-0">
				<dt class="text-xs text-ink-muted">IP address</dt>
				<dd class="num mt-1 truncate text-sm font-medium text-ink">
					{#if hideDetails}
						<span class="select-none text-ink-muted">•••.•••.•••.•••</span>
					{:else if clientIp}
						{clientIp}
					{:else if clientLoading}
						<span class="text-ink-muted">Resolving…</span>
					{:else}
						—
					{/if}
				</dd>
			</div>

			<div class="min-w-0">
				<dt class="text-xs text-ink-muted">Location</dt>
				<dd class="mt-1 truncate text-sm font-medium text-ink">
					{#if hideDetails}
						<span class="select-none text-ink-muted">Hidden</span>
					{:else if clientLocation}
						{clientLocation}
					{:else if clientLoading}
						<span class="text-ink-muted">…</span>
					{:else}
						—
					{/if}
				</dd>
			</div>

			<div class="min-w-0">
				<dt class="text-xs text-ink-muted">Provider</dt>
				<dd class="mt-1 truncate text-sm font-medium text-ink">
					{#if hideDetails}
						<span class="select-none text-ink-muted">Hidden</span>
					{:else if clientProvider}
						{clientProvider}
					{:else if clientLoading}
						<span class="text-ink-muted">…</span>
					{:else}
						—
					{/if}
				</dd>
			</div>
		</dl>

		<div class="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-3 text-xs">
			<p
				role="status"
				aria-live="polite"
				title={statusTitle || undefined}
				class={isError ? 'text-status-error' : 'text-ink-muted'}
			>
				{#if status}
					{status}{#if edge} / <span class="num text-ink-secondary">Cloudflare {edge}</span>{/if}
				{:else if edge}
					Cloudflare edge <span class="num text-ink-secondary">{edge}</span>
				{:else}
					Cloudflare edge
				{/if}
			</p>

			<button
				type="button"
				onclick={() => (hideDetails = !hideDetails)}
				class="cursor-pointer rounded-none border border-line-subtle bg-surface-tertiary px-2.5 py-1 text-[11px] text-ink-secondary transition-colors hover:border-line hover:text-ink"
			>
				{hideDetails ? 'Show details' : 'Hide details'}
			</button>
		</div>
	</div>
</div>

<style>
	.num {
		font-family: 'Barlow', var(--font-sans);
		font-variant-numeric: tabular-nums;
	}
</style>
