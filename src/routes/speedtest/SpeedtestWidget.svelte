<script lang="ts">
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

	let singleStream = $state(false);
	const streams = $derived<1 | 4>(singleStream ? 1 : 4);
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

<div class="speedtest">
	<div class="st-grid st-grid--4">
		<button class="p-button st-start" type="button" onclick={startTest}>
			{#if running}
				<span class="st-stop-icon" aria-hidden="true"></span>
				<span>Stop test</span>
			{:else}
				<svg class="st-play-icon" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
					<path d="M4 2.5v11l9.5-5.5L4 2.5z" />
				</svg>
				<span>Start test</span>
			{/if}
		</button>

		<div class="st-tile">
			<span class="st-label">Connections</span>
			<div class="st-toggle">
				<span class={{ 'is-active': !singleStream }}>Multi</span>
				<button
					class="st-switch"
					type="button"
					role="switch"
					aria-checked={singleStream}
					aria-label="Toggle between Multi and Single stream"
					disabled={running}
					onclick={() => (singleStream = !singleStream)}
				>
					<span></span>
				</button>
				<span class={{ 'is-active': singleStream }}>Single</span>
			</div>
		</div>

		<div class="st-tile">
			<span class="st-label">Latency</span>
			<p class="st-metric">
				<span class="st-metric__value font-num">{format(latency)}</span>
				<span class="st-metric__unit">ms</span>
			</p>
		</div>

		<div class="st-tile">
			<span class="st-label">Jitter</span>
			<p class="st-metric">
				<span class="st-metric__value font-num">{format(jitterVal)}</span>
				<span class="st-metric__unit">ms</span>
			</p>
		</div>
	</div>

	<div class="st-grid st-grid--2">
		{#each [{ key: 'download', title: 'Download', arrow: '↓', gradId: 'speed-grad-dl', state: download }, { key: 'upload', title: 'Upload', arrow: '↑', gradId: 'speed-grad-ul', state: upload }] as dir (dir.key)}
			<section class="st-dir">
				<div>
					<div class="st-dir__head">
						<span class="st-label st-dir__title">
							<span class="st-arrow" aria-hidden="true">{dir.arrow}</span>
							<span>{dir.title}</span>
						</span>
						{#if dir.state.note}
							<span class="st-note font-num">{dir.state.note}</span>
						{/if}
					</div>

					<p class="st-speed">
						<span class="st-speed__value font-num">{format(dir.state.rate)}</span>
						<span class="st-speed__unit">Mbps</span>
					</p>

					{#if dir.state.p50 !== null || dir.state.p95 !== null}
						<p class="st-sub font-num">
							P50 {format(dir.state.p50)} / P95 {format(dir.state.p95)}
						</p>
					{/if}
				</div>

				<div class="st-chart">
					<svg
						viewBox="0 0 300 72"
						preserveAspectRatio="none"
						role="img"
						aria-label={`${dir.title} speed over time`}
					>
						<defs>
							<linearGradient id={dir.gradId} x1="0" y1="0" x2="0" y2="1">
								<stop offset="0%" stop-color="var(--vf-color-text-default)" stop-opacity="0.14" />
								<stop offset="100%" stop-color="var(--vf-color-text-default)" stop-opacity="0" />
							</linearGradient>
						</defs>

						{#if dir.state.chart.p95Y !== null}
							<line
								x1="0"
								y1={dir.state.chart.p95Y}
								x2="300"
								y2={dir.state.chart.p95Y}
								stroke="var(--vf-color-border-high-contrast)"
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
								stroke={dir.state.active
									? 'var(--vf-color-text-default)'
									: 'var(--vf-color-text-muted)'}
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
								fill="var(--vf-color-text-default)"
							/>
						{/if}
					</svg>

					{#if dir.state.chart.p95Y !== null && dir.state.p95 !== null}
						<span class="st-p95 font-num" style="top: {(dir.state.chart.p95Y / 72) * 100}%;">
							P95 {format(dir.state.p95)}
						</span>
					{/if}
				</div>
			</section>
		{/each}
	</div>

	<div class="st-grid st-grid--4">
		<div class="st-stat">
			<span class="st-label">Download latency</span>
			<p class="st-stat__value">
				<span class="font-num">{format(download.loadedLatency)}</span>
				<span class="st-metric__unit">ms</span>
			</p>
		</div>

		<div class="st-stat">
			<span class="st-label">Downloaded</span>
			<p class="st-stat__value">
				<span class="font-num">{dlBytes.value}</span>
				<span class="st-metric__unit">{dlBytes.unit}</span>
			</p>
		</div>

		<div class="st-stat">
			<span class="st-label">Upload latency</span>
			<p class="st-stat__value">
				<span class="font-num">{format(upload.loadedLatency)}</span>
				<span class="st-metric__unit">ms</span>
			</p>
		</div>

		<div class="st-stat">
			<span class="st-label">Uploaded</span>
			<p class="st-stat__value">
				<span class="font-num">{ulBytes.value}</span>
				<span class="st-metric__unit">{ulBytes.unit}</span>
			</p>
		</div>
	</div>

	<div class="st-client">
		<dl class="st-info">
			<div>
				<dt class="st-label">IP address</dt>
				<dd class="font-num">
					{#if hideDetails}
						<span class="u-muted">•••.•••.•••.•••</span>
					{:else if clientIp}
						{clientIp}
					{:else if clientLoading}
						<span class="u-muted">Resolving.</span>
					{:else}
						-
					{/if}
				</dd>
			</div>

			<div>
				<dt class="st-label">Location</dt>
				<dd>
					{#if hideDetails}
						<span class="u-muted">Hidden</span>
					{:else if clientLocation}
						{clientLocation}
					{:else if clientLoading}
						<span class="u-muted">.</span>
					{:else}
						-
					{/if}
				</dd>
			</div>

			<div>
				<dt class="st-label">Provider</dt>
				<dd>
					{#if hideDetails}
						<span class="u-muted">Hidden</span>
					{:else if clientProvider}
						{clientProvider}
					{:else if clientLoading}
						<span class="u-muted">.</span>
					{:else}
						-
					{/if}
				</dd>
			</div>
		</dl>

		<div class="st-client__foot">
			<p
				role="status"
				aria-live="polite"
				title={statusTitle || undefined}
				class={['st-status', { 'is-error': isError }]}
			>
				{#if status}
					{status}{#if edge}
						/ <span class="font-num">{edge}</span>{/if}
				{:else if edge}
					Cloudflare edge <span class="font-num">{edge}</span>
				{:else}
					Cloudflare edge
				{/if}
			</p>

			<button
				class="p-button is-small st-details"
				type="button"
				onclick={() => (hideDetails = !hideDetails)}
			>
				{hideDetails ? 'Show details' : 'Hide details'}
			</button>
		</div>
	</div>
</div>

<style>
	.speedtest {
		display: flex;
		flex-direction: column;
		gap: 0.625rem;
		margin: 1.5rem 0;
	}

	.st-grid {
		display: grid;
		gap: 0.625rem;
	}

	.st-grid--4 {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}

	.st-grid--2 {
		grid-template-columns: minmax(0, 1fr);
	}

	.st-tile,
	.st-stat,
	.st-dir,
	.st-client {
		background: var(--vf-color-background-alt);
		border: 1px solid var(--vf-color-border-low-contrast);
		box-sizing: border-box;
		min-width: 0;
	}

	.st-tile {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		min-height: 4.5rem;
		padding: 0.625rem 0.875rem;
	}

	.speedtest .st-start {
		align-items: center;
		border-radius: 2px;
		display: inline-flex;
		gap: 0.5rem;
		justify-content: center;
		margin: 0;
		min-height: 4.5rem;
		padding: 0.5rem 0.875rem;
		width: 100%;
	}

	.st-play-icon {
		height: 0.75rem;
		width: 0.75rem;
	}

	.st-stop-icon {
		background: currentColor;
		height: 0.5rem;
		width: 0.5rem;
	}

	.st-label {
		color: var(--vf-color-text-muted);
		font-size: 0.75rem;
		font-weight: 400;
		line-height: 1.25;
		margin: 0;
		padding-top: 0;
	}

	.st-tile .st-label {
		display: block;
		margin-bottom: 0.375rem;
	}

	.st-toggle {
		align-items: center;
		display: flex;
		gap: 0.5rem;
		font-size: 0.75rem;
	}

	.st-toggle > span {
		color: var(--vf-color-text-muted);
	}

	.st-toggle > span.is-active {
		color: var(--vf-color-text-default);
		font-weight: 500;
	}

	.st-switch {
		background: var(--vf-color-border-default);
		border: 0;
		border-radius: 999px;
		cursor: pointer;
		height: 1rem;
		margin: 0;
		padding: 0;
		position: relative;
		transition: background-color 150ms ease;
		width: 1.75rem;
	}

	.st-switch > span {
		background: var(--vf-color-background-default);
		border-radius: 50%;
		display: block;
		height: 0.75rem;
		transform: translateX(0.125rem);
		transition: transform 150ms ease;
		width: 0.75rem;
	}

	.st-switch[aria-checked='true'] {
		background: var(--vf-color-text-default);
	}

	.st-switch[aria-checked='true'] > span {
		transform: translateX(0.875rem);
	}

	.st-switch:disabled {
		cursor: not-allowed;
		opacity: 0.5;
	}

	.st-switch:focus-visible {
		outline: 2px solid var(--vf-color-text-default);
		outline-offset: 2px;
	}

	.st-metric,
	.st-stat__value {
		align-items: baseline;
		display: flex;
		gap: 0.25rem;
		margin: 0;
	}

	.st-metric__value {
		font-size: 1.25rem;
		font-weight: 500;
		line-height: 1;
	}

	.st-metric__unit {
		color: var(--vf-color-text-muted);
		font-size: 0.75rem;
	}

	.st-dir {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		min-height: 13.25rem;
		padding: 1rem;
	}

	.st-dir__head {
		align-items: center;
		display: flex;
		gap: 0.75rem;
		justify-content: space-between;
	}

	.st-dir__title {
		align-items: center;
		display: inline-flex;
		gap: 0.375rem;
	}

	.st-arrow {
		color: var(--vf-color-text-muted);
	}

	.st-note {
		color: var(--vf-color-text-muted);
		font-size: 0.6875rem;
	}

	.st-speed {
		align-items: baseline;
		display: flex;
		gap: 0.375rem;
		margin: 0.875rem 0 0;
	}

	.st-speed__value {
		font-size: 2.75rem;
		font-weight: 500;
		letter-spacing: -0.03em;
		line-height: 1;
	}

	.st-speed__unit {
		color: var(--vf-color-text-muted);
		font-size: 0.875rem;
	}

	.st-sub {
		color: var(--vf-color-text-muted);
		font-size: 0.6875rem;
		margin: 0.375rem 0 0;
	}

	.st-chart {
		height: 4rem;
		margin-top: 1rem;
		position: relative;
		width: 100%;
	}

	.st-chart svg {
		display: block;
		height: 100%;
		overflow: visible;
		width: 100%;
	}

	.st-p95 {
		color: var(--vf-color-text-muted);
		font-size: 0.625rem;
		line-height: 1;
		padding-bottom: 0.125rem;
		pointer-events: none;
		position: absolute;
		right: 0;
		transform: translateY(-100%);
	}

	.st-stat {
		padding: 0.625rem 0.875rem;
	}

	.st-stat__value {
		margin-top: 0.375rem;
	}

	.st-stat__value > span:first-child {
		font-size: 1.125rem;
		font-weight: 500;
		line-height: 1;
	}

	.st-client {
		padding: 1rem;
	}

	.st-info {
		display: grid;
		gap: 1rem;
		grid-template-columns: minmax(0, 1fr);
		margin: 0;
	}

	.st-info dd {
		font-size: 0.875rem;
		font-weight: 500;
		margin: 0.25rem 0 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.st-client__foot {
		align-items: center;
		border-top: 1px solid var(--vf-color-border-low-contrast);
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		justify-content: space-between;
		margin-top: 0.875rem;
		padding-top: 0.75rem;
	}

	.st-status {
		color: var(--vf-color-text-muted);
		font-size: 0.75rem;
		margin: 0;
	}

	.st-status.is-error {
		color: var(--app-error);
	}

	.speedtest .st-details {
		font-size: 0.75rem;
		margin: 0;
		min-height: auto;
		padding: 0.25rem 0.625rem;
	}

	@media (min-width: 640px) {
		.st-grid--4 {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}

		.st-grid--2 {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		.st-info {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
</style>
