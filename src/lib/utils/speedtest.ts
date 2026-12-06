// Browser-to-edge measurements ported from gengyue2468/www.
// No backend proxy, analytics submission, or background test:
// the caller explicitly owns each run and its abort signal.
export const CLOUDFLARE_DOWNLOAD = 'https://speed.cloudflare.com/__down';
export const CLOUDFLARE_UPLOAD = 'https://speed.cloudflare.com/__up';
export const MIB = 1024 * 1024;

export interface SpeedtestSettings {
	sampleMs: number;
	warmupSeconds: number;
	minimumSeconds: number;
	maximumSeconds: number;
	windowSeconds: number;
	stableSeconds: number;
	tolerance: number;
	requestTimeoutMs: number;
	pingIntervalMs: number;
	idlePingIntervalMs: number;
	phasePauseMs: number;
	streamStaggerMs: number;
	maxRateLimitRetries: number;
	latencyBudgetMs: number;
	downloadInitial: number;
	downloadMaximum: number;
	uploadInitial: number;
	uploadMaximum: number;
	targetRequestSeconds: number;
}

export interface ClientInfo {
	ip: string;
	colo: string;
	city: string;
	country: string;
	asn: string;
	provider: string;
}

export type SpeedtestDirection = 'download' | 'upload';
export type SpeedtestPhase = 'latency' | SpeedtestDirection;
export type PhaseEndReason = 'stable' | 'time' | 'limit' | 'interrupted';

export interface PhaseSnapshot {
	phase: SpeedtestDirection;
	rate: number | null;
	instantRate?: number | null;
	p50?: number | null;
	p95?: number | null;
	peak?: number | null;
	bytes: number;
	reservedBytes?: number;
	elapsed: number;
	streams?: number;
	degraded?: boolean;
	loadedLatency?: number | null;
	qualified?: boolean;
	final: boolean;
	reason?: PhaseEndReason | null;
}

export type SpeedtestUpdate =
	| {
			phase: 'latency';
			latency: number | null;
			jitter: number | null;
			server: string;
			retrying?: false;
	  }
	| (PhaseSnapshot & { server: string; retrying?: false })
	| {
			phase: SpeedtestPhase;
			retrying: true;
			retryMs: number;
			server: string;
	  };

export interface SpeedtestResult {
	latency: number | null;
	jitter: number | null;
	server: string;
	download: PhaseSnapshot;
	upload: PhaseSnapshot;
}

interface HttpStatusError extends Error {
	httpStatus?: number;
	retryMs?: number;
}

interface ThroughputSample {
	start: number;
	end: number;
	bytes: number;
}

interface RateEstimate {
	time: number;
	rate: number;
}

const DEFAULTS: SpeedtestSettings = {
	sampleMs: 200,
	warmupSeconds: 1.5,
	minimumSeconds: 6.5,
	maximumSeconds: 14,
	windowSeconds: 4,
	stableSeconds: 2,
	tolerance: 0.045,
	requestTimeoutMs: 6000,
	pingIntervalMs: 1200,
	idlePingIntervalMs: 250,
	phasePauseMs: 800,
	streamStaggerMs: 200,
	maxRateLimitRetries: 3,
	latencyBudgetMs: 4000,
	downloadInitial: MIB,
	downloadMaximum: 8 * MIB,
	uploadInitial: 256 * 1024,
	uploadMaximum: 4 * MIB,
	targetRequestSeconds: 1.5
};

const FETCH_OPTIONS: RequestInit = {
	mode: 'cors',
	credentials: 'omit',
	cache: 'no-store',
	referrerPolicy: 'no-referrer'
};

let cooldownUntil = 0;

export function speedtestCooldownMs(): number {
	return Math.max(0, cooldownUntil - Date.now());
}

async function edgeRequest(
	request: typeof fetch,
	url: string,
	options: RequestInit & { signal: AbortSignal }
): Promise<Response> {
	checkSignal(options.signal);
	if (speedtestCooldownMs()) {
		throw new Error('Cloudflare cooldown is active. Please wait before trying again.');
	}
	return request(url, options);
}

export function percentile(values: number[], p: number): number | null {
	if (!values.length) return null;
	const sorted = [...values].sort((a, b) => a - b);
	const clamped = Math.max(0, Math.min(1, p));
	const idx = (sorted.length - 1) * clamped;
	const lo = Math.floor(idx);
	const hi = Math.ceil(idx);
	if (lo === hi) return sorted[lo];
	return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export function median(values: number[]): number | null {
	return percentile(values, 0.5);
}

export function jitter(values: number[]): number | null {
	if (values.length < 2) return null;
	return (
		values.slice(1).reduce((sum, value, i) => sum + Math.abs(value - values[i]), 0) /
		(values.length - 1)
	);
}

// Time-weighted throughput, retaining stalls and request-turnover gaps.
export function windowRate(
	samples: ThroughputSample[],
	windowSeconds = 4,
	warmupSeconds = 1.5
): number {
	if (!samples.length) return 0;
	const end = samples[samples.length - 1].end;
	const start = Math.max(end > warmupSeconds ? warmupSeconds : 0, end - windowSeconds);
	if (end <= start) return 0;
	let bytes = 0;
	for (const sample of samples) {
		const overlap = Math.max(0, Math.min(end, sample.end) - Math.max(start, sample.start));
		if (sample.end > sample.start) {
			bytes += (sample.bytes * overlap) / (sample.end - sample.start);
		}
	}
	return (bytes * 8) / (end - start) / 1e6;
}

export function isStable(
	estimates: RateEstimate[],
	elapsed: number,
	settings: SpeedtestSettings = DEFAULTS
): boolean {
	if (elapsed < settings.minimumSeconds) return false;
	const recent = estimates.filter((point) => point.time >= elapsed - settings.stableSeconds);
	const current = recent[recent.length - 1]?.rate || 0;
	return (
		current > 0 &&
		recent.length >= 2 &&
		recent[0].time <= elapsed - settings.stableSeconds + (settings.sampleMs / 1000) * 1.5 &&
		recent.every((point) => Math.abs(point.rate - current) / current <= settings.tolerance)
	);
}

export class PayloadBudget {
	limit: number;
	used = 0;

	constructor(limit: number) {
		this.limit = limit;
	}

	take(wanted: number): number {
		const bytes = Math.max(0, Math.min(Math.floor(wanted), this.limit - this.used));
		this.used += bytes;
		return bytes;
	}
}

function abortError(): DOMException {
	return new DOMException('Test stopped', 'AbortError');
}

function checkSignal(signal: AbortSignal): void {
	if (signal.aborted) throw (signal.reason as Error | undefined) || abortError();
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
	return new Promise((resolve, reject) => {
		if (signal.aborted) {
			reject((signal.reason as Error | undefined) || abortError());
			return;
		}
		const onAbort = () => {
			clearTimeout(timer);
			reject((signal.reason as Error | undefined) || abortError());
		};
		const timer = setTimeout(() => {
			signal.removeEventListener('abort', onAbort);
			resolve();
		}, ms);
		signal.addEventListener('abort', onAbort, { once: true });
	});
}

async function requestScope<T>(
	parent: AbortSignal,
	timeoutMs: number | { responseTimeoutMs: number; idleTimeoutMs: number },
	callback: (signal: AbortSignal, touch: () => void) => Promise<T>
): Promise<T> {
	checkSignal(parent);
	const controller = new AbortController();
	const onAbort = () => controller.abort(parent.reason);
	parent.addEventListener('abort', onAbort, { once: true });
	const transfer = typeof timeoutMs === 'object' ? timeoutMs : null;
	let timer: ReturnType<typeof setTimeout> | undefined;
	const arm = (ms: number, message: string) => {
		clearTimeout(timer);
		timer = setTimeout(() => controller.abort(new Error(message)), ms);
	};
	arm(
		transfer?.responseTimeoutMs ?? (timeoutMs as number),
		transfer ? 'Timed out waiting for the server response.' : 'Cloudflare request timed out.'
	);
	const touch = () => {
		if (transfer && !controller.signal.aborted) {
			arm(
				transfer.idleTimeoutMs,
				'Download stalled: no data received before the idle timeout.'
			);
		}
	};
	try {
		return await callback(controller.signal, touch);
	} catch (error) {
		if (!parent.aborted && controller.signal.aborted) throw controller.signal.reason;
		throw error;
	} finally {
		clearTimeout(timer);
		parent.removeEventListener('abort', onAbort);
	}
}

function checkResponse(response: Response): void {
	if (response.ok) return;
	void response.body?.cancel().catch(() => {});
	const retryAfter = response.headers.get('retry-after');
	const delay =
		retryAfter && /^\d+$/.test(retryAfter)
			? Number(retryAfter) * 1000
			: Date.parse(retryAfter || '') - Date.now();
	const retryMs = Math.max(1000, Number.isFinite(delay) ? delay : 5000);
	const error: HttpStatusError = new Error(
		response.status === 429
			? 'Cloudflare is limiting requests. Wait at least a minute before retrying.'
			: response.status === 403
				? 'Cloudflare refused this request. Wait before retrying; your IP or route may be blocked.'
				: `Cloudflare returned HTTP ${response.status}.`
	);
	error.httpStatus = response.status;
	error.retryMs = retryMs;
	throw error;
}

function responseHeader(response: Response, ...names: string[]): string {
	for (const name of names) {
		const value = response.headers.get(name);
		if (value) return value;
	}
	return '';
}

interface IpWhoIsResponse {
	success?: boolean;
	ip?: string;
	city?: string;
	country_code?: string;
	connection?: {
		asn?: number;
		org?: string;
		isp?: string;
	};
}

export async function fetchCloudflareClientInfo({
	signal,
	onPartial,
	request = (...args) => fetch(...args)
}: {
	signal: AbortSignal;
	onPartial?: (info: ClientInfo) => void;
	request?: typeof fetch;
}): Promise<ClientInfo> {
	checkSignal(signal);
	const info: ClientInfo = {
		ip: '',
		colo: '',
		city: '',
		country: '',
		asn: '',
		provider: ''
	};

	const emit = () => {
		if (!signal.aborted) {
			onPartial?.({
				...info,
				provider: info.provider || (info.asn ? `AS${info.asn}` : '')
			});
		}
	};

	// Run CORS-safe Cloudflare __down?bytes=0 (for edge colo + cf-meta-* headers)
	// and ipwho.is (for ISP / city / IP) in parallel — avoids /meta (no CORS) and /cdn-cgi/trace (often ad-blocked).
	const cfTask = requestScope(signal, 5000, async (requestSignal) => {
		const response = await edgeRequest(
			request,
			`${CLOUDFLARE_DOWNLOAD}?bytes=0&nonce=client-${Date.now()}`,
			{ ...FETCH_OPTIONS, signal: requestSignal }
		);
		checkResponse(response);
		info.ip ||= responseHeader(response, 'cf-meta-ip', 'ip');
		info.colo ||= responseHeader(response, 'cf-meta-colo', 'colo');
		info.city ||= responseHeader(response, 'cf-meta-city', 'city');
		info.country ||= responseHeader(response, 'cf-meta-country', 'country');
		info.asn ||= responseHeader(response, 'cf-meta-asn', 'asn');
		await response.arrayBuffer();
		emit();
	}).catch((error) => {
		if (signal.aborted) throw error;
	});

	const geoTask = requestScope(signal, 5000, async (requestSignal) => {
		const response = await request('https://ipwho.is/', {
			...FETCH_OPTIONS,
			signal: requestSignal
		});
		checkResponse(response);
		const geo = (await response.json()) as IpWhoIsResponse;
		if (geo.success !== false) {
			info.ip ||= geo.ip || '';
			info.city ||= geo.city || '';
			info.country ||= geo.country_code || '';
			info.asn ||= geo.connection?.asn ? String(geo.connection.asn) : '';
			info.provider ||= geo.connection?.isp || geo.connection?.org || '';
			emit();
		}
	}).catch((error) => {
		if (signal.aborted) throw error;
	});

	await Promise.all([cfTask, geoTask]);

	info.provider ||= info.asn ? `AS${info.asn}` : '';
	emit();
	return info;
}

function randomPayload(bytes: number): Uint8Array<ArrayBuffer> {
	const buffer = new ArrayBuffer(bytes);
	const data = new Uint8Array(buffer);
	for (let i = 0; i < data.length; i += 65536) {
		crypto.getRandomValues(data.subarray(i, i + 65536));
	}
	return data;
}

export async function runSpeedTest({
	streams = 1,
	budgetBytes = 256 * MIB,
	signal,
	onUpdate = () => {},
	request = (...args) => fetch(...args),
	clock = () => performance.now(),
	settings: overrides = {}
}: {
	streams?: 1 | 4;
	budgetBytes?: number;
	signal: AbortSignal;
	onUpdate?: (update: SpeedtestUpdate) => void;
	request?: typeof fetch;
	clock?: () => number;
	settings?: Partial<SpeedtestSettings>;
}): Promise<SpeedtestResult> {
	if (![1, 4].includes(streams) || !Number.isSafeInteger(budgetBytes) || budgetBytes <= 0) {
		throw new Error('Invalid test settings.');
	}
	const settings: SpeedtestSettings = { ...DEFAULTS, ...overrides };
	const run = new AbortController();
	const onAbort = () => run.abort(signal.reason);
	checkSignal(signal);
	if (speedtestCooldownMs()) {
		throw new Error('Please wait for the cooldown before starting another test.');
	}
	signal.addEventListener('abort', onAbort, { once: true });

	let sequence = 0;
	let server = '';
	let rateLimitRetries = 0;

	const policies: Record<SpeedtestDirection, { maximum: number; lanes: number }> = {
		download: { maximum: settings.downloadMaximum, lanes: streams },
		upload: { maximum: settings.uploadMaximum, lanes: streams }
	};

	const report = (
		update:
			| { phase: 'latency'; latency: number | null; jitter: number | null }
			| PhaseSnapshot
			| { phase: SpeedtestPhase; retrying: true; retryMs: number }
	) => {
		if (!run.signal.aborted) onUpdate({ ...update, server });
	};
	const nonce = () => `${Date.now()}-${sequence++}`;

	async function pingOnce(parent: AbortSignal): Promise<number> {
		return requestScope(parent, settings.requestTimeoutMs, async (requestSignal) => {
			const url = `${CLOUDFLARE_DOWNLOAD}?bytes=0&nonce=${nonce()}`;
			let started = 0;
			const response = await edgeRequest(
				(...args) => {
					started = clock();
					return request(...args);
				},
				url,
				{ ...FETCH_OPTIONS, signal: requestSignal }
			);
			checkResponse(response);
			const headersAt = clock();
			server = responseHeader(response, 'cf-meta-colo', 'colo') || server;
			await response.arrayBuffer();
			const entries = performance.getEntriesByName(url, 'resource');
			const timing = entries[entries.length - 1] as PerformanceResourceTiming | undefined;
			return timing && timing.requestStart > 0 && timing.responseStart > 0
				? timing.responseStart - timing.requestStart
				: headersAt - started;
		});
	}

	async function waitForRateLimit(error: HttpStatusError, phase: SpeedtestPhase): Promise<void> {
		if (error.httpStatus !== 429 || rateLimitRetries++ >= settings.maxRateLimitRetries) {
			if (error.httpStatus === 429) {
				cooldownUntil = Math.max(cooldownUntil, Date.now() + Math.max(60000, error.retryMs || 0));
			}
			throw error;
		}
		const retryMs = Math.max(error.retryMs || 0, 5000 * 2 ** (rateLimitRetries - 1));
		report({ phase, retrying: true, retryMs });
		await sleep(retryMs, run.signal);
	}

	async function ping(parent: AbortSignal): Promise<number | null> {
		let failures = 0;
		for (;;) {
			try {
				return await pingOnce(parent);
			} catch (err) {
				const error = err as HttpStatusError;
				checkSignal(parent);
				if (!error.httpStatus || error.httpStatus === 403 || error.httpStatus >= 500) {
					if (++failures >= 3) return null;
					await sleep(500 * failures, parent);
					continue;
				}
				await waitForRateLimit(error, 'latency');
			}
		}
	}

	async function measure(
		direction: SpeedtestDirection,
		budget = new PayloadBudget(budgetBytes),
		earlierBytes = 0
	): Promise<PhaseSnapshot> {
		const policy = policies[direction];
		const phase = new AbortController();
		const stop = () => phase.abort();
		run.signal.addEventListener('abort', stop, { once: true });

		const samples: ThroughputSample[] = [];
		const estimates: RateEstimate[] = [];
		const chartRates: number[] = [];
		const loadedPings: number[] = [];
		const started = clock();
		let last = started;
		let bytes = 0;
		let previousBytes = 0;
		let workersLeft: number = streams;
		let reason: PhaseEndReason = 'time';
		let failure: HttpStatusError | null = null;
		let lastTransferError: HttpStatusError | null = null;
		const recovering = new Set<number>();
		const payload =
			direction === 'upload' ? randomPayload(Math.min(settings.uploadMaximum, budgetBytes)) : null;

		let snapshot: PhaseSnapshot = {
			phase: direction,
			rate: null,
			instantRate: null,
			p50: null,
			p95: null,
			peak: null,
			bytes: earlierBytes,
			elapsed: 0,
			final: false
		};

		const sample = (final: boolean): number => {
			const now = clock();
			if (now > last) {
				samples.push({
					start: (last - started) / 1000,
					end: (now - started) / 1000,
					bytes: bytes - previousBytes
				});
			}
			previousBytes = bytes;
			last = now;
			const elapsed = (now - started) / 1000;
			// 4s time-weighted window for stable headline rate; 1.4s short window for responsive chart curve
			const rate = windowRate(samples, settings.windowSeconds, settings.warmupSeconds);
			const instantRate = windowRate(samples, 1.4, 0);
			estimates.push({ time: elapsed, rate });
			if (instantRate > 0) chartRates.push(instantRate);

			const postWarmup = estimates
				.filter((e) => e.time >= settings.warmupSeconds && e.rate > 0)
				.map((e) => e.rate);
			const statsPool = postWarmup.length >= 2 ? postWarmup : chartRates;

			snapshot = {
				phase: direction,
				rate,
				instantRate,
				p50: percentile(statsPool, 0.5),
				p95: percentile(statsPool, 0.95),
				peak: statsPool.length ? Math.max(...statsPool) : null,
				bytes: earlierBytes + bytes,
				reservedBytes: budget.used,
				elapsed,
				streams: policy.lanes,
				degraded: policy.lanes < streams,
				loadedLatency: median(loadedPings.slice(-20)),
				qualified: elapsed >= settings.minimumSeconds && recovering.size === 0,
				final,
				reason: final ? reason : null
			};
			report(snapshot);
			return elapsed;
		};

		async function worker(index: number): Promise<void> {
			let wanted = direction === 'download' ? settings.downloadInitial : settings.uploadInitial;
			let consecutiveFailures = 0;
			try {
				if (index) await sleep(index * settings.streamStaggerMs, phase.signal);
				while (!phase.signal.aborted) {
					if (index >= policy.lanes) {
						recovering.delete(index);
						return;
					}
					const size = budget.take(Math.min(wanted, policy.maximum));
					if (!size) return;
					try {
						let began = clock();
						const transferRequest: typeof fetch = (...args) => {
							began = clock();
							return request(...args);
						};
						await requestScope(
							phase.signal,
							{
								responseTimeoutMs:
									direction === 'upload'
										? settings.maximumSeconds * 1000
										: settings.requestTimeoutMs,
								idleTimeoutMs: settings.requestTimeoutMs
							},
							async (requestSignal, touch) => {
								if (direction === 'download') {
									const response = await edgeRequest(
										transferRequest,
										`${CLOUDFLARE_DOWNLOAD}?bytes=${size}&nonce=${nonce()}`,
										{ ...FETCH_OPTIONS, signal: requestSignal }
									);
									checkResponse(response);
									touch();
									server = responseHeader(response, 'cf-meta-colo', 'colo') || server;
									if (!response.body) {
										throw new Error('Streaming downloads are unavailable in this browser.');
									}
									const reader = response.body.getReader();
									let received = 0;
									try {
										for (;;) {
											const chunk = await reader.read();
											if (chunk.done) break;
											touch();
											checkSignal(requestSignal);
											received += chunk.value.byteLength;
											if (received > size) {
												throw new Error('Cloudflare sent an unexpected download size.');
											}
											bytes += chunk.value.byteLength;
										}
										if (received !== size) {
											throw new Error('Cloudflare download was incomplete.');
										}
									} finally {
										await reader.cancel().catch(() => {});
										reader.releaseLock();
									}
								} else {
									const response = await edgeRequest(
										transferRequest,
										`${CLOUDFLARE_UPLOAD}?bytes=${size}`,
										{
											...FETCH_OPTIONS,
											method: 'POST',
											body: payload!.subarray(0, size),
											signal: requestSignal
										}
									);
									checkResponse(response);
									await response.body?.cancel();
									checkSignal(requestSignal);
									bytes += size;
								}
							}
						);
						consecutiveFailures = 0;
						recovering.delete(index);
						const seconds = Math.max(0.001, (clock() - began) / 1000);
						const maximum = policy.maximum;
						const target = Math.max(64 * 1024, (size / seconds) * settings.targetRequestSeconds);
						wanted = Math.min(maximum, wanted * 2, 2 ** Math.ceil(Math.log2(target)));
						if (wanted === maximum && seconds < 0.1) await sleep(100, phase.signal);
					} catch (err) {
						if (phase.signal.aborted) return;
						const error = err as HttpStatusError;
						const detail =
							error instanceof TypeError
								? 'Network/CORS failure; the browser did not expose an HTTP status.'
								: error.message || 'Request failed.';
						const contextual: HttpStatusError = new Error(
							`${direction === 'download' ? 'Download' : 'Upload'} (${(size / MIB).toFixed(2)} MiB): ${detail}`,
							{ cause: error }
						);
						contextual.httpStatus = error.httpStatus;
						contextual.retryMs = error.retryMs;
						if (error.httpStatus && error.httpStatus !== 403 && error.httpStatus < 500) {
							throw contextual;
						}
						lastTransferError = contextual;
						recovering.add(index);
						++consecutiveFailures;
						policy.maximum = Math.min(policy.maximum, Math.max(64 * 1024, Math.floor(size / 2)));
						wanted = Math.min(wanted, policy.maximum);
						if (consecutiveFailures >= 2 && policy.lanes > 1) {
							policy.lanes = Math.max(1, Math.ceil(policy.lanes / 2));
							estimates.length = 0;
						}
						await sleep(Math.min(4000, 1000 * 2 ** (consecutiveFailures - 1)), phase.signal);
					}
				}
			} catch (err) {
				if (!phase.signal.aborted) {
					failure = err as HttpStatusError;
					stop();
				}
			} finally {
				workersLeft--;
			}
		}

		const pinger = (async () => {
			try {
				while (!phase.signal.aborted) {
					await sleep(settings.pingIntervalMs, phase.signal);
					try {
						loadedPings.push(await pingOnce(phase.signal));
					} catch (err) {
						const error = err as HttpStatusError;
						if (error.httpStatus === 429) {
							failure = error;
							stop();
						}
					}
				}
			} catch {
				// Phase owns this task.
			}
		})();

		const deadline = setTimeout(stop, settings.maximumSeconds * 1000);
		report({ phase: direction, rate: null, bytes: earlierBytes, elapsed: 0, final: false });
		const workers = Array.from({ length: streams }, (_, index) => worker(index));
		try {
			while (!phase.signal.aborted) {
				await sleep(settings.sampleMs, phase.signal);
				const elapsed = sample(false);
				if (workersLeft === 0) {
					reason = 'limit';
					break;
				}
				if (recovering.size === 0 && isStable(estimates, elapsed, settings)) {
					reason = 'stable';
					break;
				}
			}
		} catch (error) {
			if (!phase.signal.aborted) throw error;
		} finally {
			stop();
			clearTimeout(deadline);
			await Promise.allSettled([...workers, pinger]);
			run.signal.removeEventListener('abort', stop);
		}
		checkSignal(run.signal);
		if (failure) {
			await waitForRateLimit(failure, direction);
			if (budget.used >= budget.limit) {
				throw new Error('Payload safety limit reached while retrying. Results are incomplete.');
			}
			return measure(direction, budget, earlierBytes + bytes);
		}
		if (bytes === 0) {
			throw (
				lastTransferError ||
				new Error(`No ${direction} data was confirmed before the time limit.`)
			);
		}
		if (recovering.size) reason = 'interrupted';
		sample(true);
		return snapshot;
	}

	try {
		report({ phase: 'latency', latency: null, jitter: null });
		await ping(run.signal); // Warm up the connection; exclude DNS/TLS setup.
		const points: number[] = [];
		const began = clock();
		while (
			points.length < 5 &&
			(points.length < 3 || clock() - began < Math.min(2000, settings.latencyBudgetMs))
		) {
			if (clock() - began >= settings.latencyBudgetMs) break;
			await sleep(settings.idlePingIntervalMs, run.signal);
			const latency = await ping(run.signal);
			if (latency !== null && Number.isFinite(latency)) points.push(latency);
			report({ phase: 'latency', latency: median(points), jitter: jitter(points) });
		}
		const download = await measure('download');
		checkSignal(run.signal);
		await sleep(settings.phasePauseMs, run.signal);
		const upload = await measure('upload');
		return { latency: median(points), jitter: jitter(points), server, download, upload };
	} finally {
		cooldownUntil = Math.max(cooldownUntil, Date.now() + 10000);
		run.abort();
		signal.removeEventListener('abort', onAbort);
	}
}
