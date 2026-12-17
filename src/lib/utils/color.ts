export const TONE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
export type ToneStep = (typeof TONE_STEPS)[number];
export type TonalScale = Record<ToneStep, string>;

export interface TrackTheme {
	source: string;
	mode: 'light' | 'dark';
	scale: TonalScale;
	bg: string;
	bgSubtle: string;
	surface: string;
	surfaceMuted: string;
	border: string;
	borderStrong: string;
	fg: string;
	fgSecondary: string;
	fgMuted: string;
	accent: string;
	accentHover: string;
	onAccent: string;
	glow: string;
	glowSecondary: string;
	shadow: string;
	coverShadow: string;
}

interface Rgb {
	r: number;
	g: number;
	b: number;
}

interface Oklch {
	l: number;
	c: number;
	h: number;
}

const DEFAULT_SOURCE = '#1db954';
const HEX_COLOR_RE = /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/;

const STEP_LIGHTNESS: Record<ToneStep, number> = {
	50: 0.975,
	100: 0.942,
	200: 0.882,
	300: 0.798,
	400: 0.695,
	500: 0.585,
	600: 0.485,
	700: 0.395,
	800: 0.305,
	900: 0.225,
	950: 0.155
};

const STEP_CHROMA_FACTOR: Record<ToneStep, number> = {
	50: 0.16,
	100: 0.28,
	200: 0.46,
	300: 0.68,
	400: 0.88,
	500: 1.0,
	600: 0.96,
	700: 0.84,
	800: 0.66,
	900: 0.48,
	950: 0.34
};

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

function normalizeHex(input: string | null | undefined): string {
	if (!input) return DEFAULT_SOURCE;
	const trimmed = input.trim();
	const match = HEX_COLOR_RE.exec(trimmed);
	if (!match) return DEFAULT_SOURCE;

	const raw = match[1];
	if (raw.length === 3) {
		return `#${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`.toLowerCase();
	}

	return `#${raw.toLowerCase()}`;
}

function hexToRgb(hex: string): Rgb {
	const value = parseInt(hex.slice(1), 16);
	return {
		r: ((value >> 16) & 255) / 255,
		g: ((value >> 8) & 255) / 255,
		b: (value & 255) / 255
	};
}

function rgbToHex({ r, g, b }: Rgb): string {
	const toByte = (n: number) =>
		Math.round(clamp(n, 0, 1) * 255)
			.toString(16)
			.padStart(2, '0');
	return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

function srgbToLinear(c: number): number {
	return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(c: number): number {
	return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
}

function rgbToOklch(rgb: Rgb): Oklch {
	const lr = srgbToLinear(rgb.r);
	const lg = srgbToLinear(rgb.g);
	const lb = srgbToLinear(rgb.b);

	const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
	const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
	const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

	const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
	const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
	const b = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;

	const c = Math.hypot(a, b);
	let h = (Math.atan2(b, a) * 180) / Math.PI;
	if (h < 0) h += 360;

	return { l: L, c, h: Number.isFinite(h) ? h : 0 };
}

function oklchToLinearRgb({ l, c, h }: Oklch): Rgb {
	const rad = (h * Math.PI) / 180;
	const a = c * Math.cos(rad);
	const b = c * Math.sin(rad);

	const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
	const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
	const s_ = l - 0.0894841775 * a - 1.291485548 * b;

	const l3 = l_ * l_ * l_;
	const m3 = m_ * m_ * m_;
	const s3 = s_ * s_ * s_;

	return {
		r: 4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
		g: -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
		b: -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3
	};
}

function isInGamut(rgb: Rgb): boolean {
	const eps = 1e-4;
	return (
		rgb.r >= -eps &&
		rgb.r <= 1 + eps &&
		rgb.g >= -eps &&
		rgb.g <= 1 + eps &&
		rgb.b >= -eps &&
		rgb.b <= 1 + eps
	);
}

function oklchToHex(l: number, c: number, h: number): string {
	const clampedL = clamp(l, 0, 1);
	const targetC = Math.max(0, c);
	const direct = oklchToLinearRgb({ l: clampedL, c: targetC, h });

	let linear = direct;
	if (!isInGamut(direct)) {
		let lo = 0;
		let hi = targetC;
		for (let i = 0; i < 16; i += 1) {
			const mid = (lo + hi) / 2;
			if (isInGamut(oklchToLinearRgb({ l: clampedL, c: mid, h }))) {
				lo = mid;
			} else {
				hi = mid;
			}
		}
		linear = oklchToLinearRgb({ l: clampedL, c: lo, h });
	}

	return rgbToHex({
		r: linearToSrgb(clamp(linear.r, 0, 1)),
		g: linearToSrgb(clamp(linear.g, 0, 1)),
		b: linearToSrgb(clamp(linear.b, 0, 1))
	});
}

function relativeLuminance(hex: string): number {
	const { r, g, b } = hexToRgb(hex);
	return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

export function contrastRatio(hexA: string, hexB: string): number {
	const lumA = relativeLuminance(hexA);
	const lumB = relativeLuminance(hexB);
	const lighter = Math.max(lumA, lumB);
	const darker = Math.min(lumA, lumB);
	return (lighter + 0.05) / (darker + 0.05);
}

function pickHighContrast(
	background: string,
	lightCandidate: string,
	darkCandidate: string
): string {
	return contrastRatio(background, lightCandidate) >= contrastRatio(background, darkCandidate)
		? lightCandidate
		: darkCandidate;
}

function withAlpha(hex: string, alpha: number): string {
	const { r, g, b } = hexToRgb(hex);
	return `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${alpha})`;
}

export function createTrackTheme(dominantColor: string | null | undefined): TrackTheme {
	const source = normalizeHex(dominantColor);
	const origin = rgbToOklch(hexToRgb(source));
	const isAchromatic = origin.c < 0.018;
	const hue = origin.c < 0.001 ? 260 : origin.h;

	// Preserve true neutral sleeves for near-white/gray covers while keeping chromatic covers expressive.
	const peakChroma = isAchromatic
		? Math.min(origin.c, 0.008)
		: clamp(Math.max(origin.c * 1.05, 0.075), 0.075, 0.2);

	const scale = {} as TonalScale;
	for (const step of TONE_STEPS) {
		scale[step] = oklchToHex(STEP_LIGHTNESS[step], peakChroma * STEP_CHROMA_FACTOR[step], hue);
	}

	const mode: 'light' | 'dark' = origin.l >= 0.74 ? 'light' : 'dark';

	if (mode === 'light') {
		const surfaceChroma = isAchromatic
			? Math.min(origin.c, 0.004)
			: Math.min(peakChroma * 0.25, 0.036);
		const bg = oklchToHex(0.965, surfaceChroma, hue);
		const bgSubtle = bg;
		const surface = oklchToHex(0.992, surfaceChroma * 0.5, hue);
		const surfaceMuted = oklchToHex(0.938, surfaceChroma * 0.95, hue);
		const fg = oklchToHex(
			0.255,
			isAchromatic ? Math.min(origin.c, 0.006) : Math.min(peakChroma * 0.65, 0.085),
			hue
		);
		const fgSecondary = oklchToHex(
			0.4,
			isAchromatic ? Math.min(origin.c, 0.006) : Math.min(peakChroma * 0.52, 0.072),
			hue
		);
		const fgMuted = oklchToHex(
			0.52,
			isAchromatic ? Math.min(origin.c, 0.005) : Math.min(peakChroma * 0.4, 0.055),
			hue
		);
		const accent = isAchromatic
			? oklchToHex(0.24, Math.min(origin.c, 0.006), hue)
			: oklchToHex(0.42, clamp(peakChroma * 1.05, 0.09, 0.2), hue);
		const accentHover = isAchromatic
			? oklchToHex(0.31, Math.min(origin.c, 0.006), hue)
			: oklchToHex(0.35, clamp(peakChroma * 1.05, 0.09, 0.2), hue);
		const onAccent = pickHighContrast(
			accent,
			oklchToHex(0.955, isAchromatic ? 0.004 : Math.min(peakChroma * 0.2, 0.03), hue),
			oklchToHex(0.22, isAchromatic ? 0.005 : Math.min(peakChroma * 0.5, 0.06), hue)
		);

		const shadowTone = oklchToHex(
			0.24,
			isAchromatic ? Math.min(origin.c, 0.004) : Math.min(peakChroma * 0.72, 0.11),
			hue
		);

		return {
			source,
			mode,
			scale,
			bg,
			bgSubtle,
			surface,
			surfaceMuted,
			border: withAlpha(fg, 0.055),
			borderStrong: withAlpha(fg, 0.11),
			fg,
			fgSecondary,
			fgMuted,
			accent,
			accentHover,
			onAccent,
			glow: withAlpha(scale[300], 0.42),
			glowSecondary: withAlpha(isAchromatic ? scale[200] : scale[400], 0.22),
			shadow: withAlpha(shadowTone, 0.22),
			coverShadow: `0 24px 56px -14px ${withAlpha(shadowTone, 0.28)}, 0 10px 24px -10px ${withAlpha(shadowTone, 0.16)}`
		};
	}

	// Calm dark charcoal canvas with a whisper of cover hue; the cover color lives in the ambient glow
	const darkBaseChroma = isAchromatic
		? Math.min(origin.c, 0.004)
		: Math.min(peakChroma * 0.16, 0.022);
	const bg = oklchToHex(0.155, darkBaseChroma, hue);
	const bgSubtle = bg;
	const surface = oklchToHex(0.205, darkBaseChroma * 1.1, hue);
	const surfaceMuted = oklchToHex(0.255, darkBaseChroma * 1.1, hue);
	// Subtly cover-tinted typography & controls (high contrast, never harsh pure white or muddy pastel)
	const fg = oklchToHex(
		0.955,
		isAchromatic ? Math.min(origin.c, 0.004) : Math.min(peakChroma * 0.22, 0.032),
		hue
	);
	const fgSecondary = oklchToHex(
		0.79,
		isAchromatic ? Math.min(origin.c, 0.004) : Math.min(peakChroma * 0.36, 0.055),
		hue
	);
	const fgMuted = oklchToHex(
		0.64,
		isAchromatic ? Math.min(origin.c, 0.004) : Math.min(peakChroma * 0.32, 0.048),
		hue
	);
	const accent = oklchToHex(
		0.94,
		isAchromatic ? Math.min(origin.c, 0.004) : Math.min(peakChroma * 0.3, 0.046),
		hue
	);
	const accentHover = oklchToHex(
		0.85,
		isAchromatic ? Math.min(origin.c, 0.004) : Math.min(peakChroma * 0.36, 0.056),
		hue
	);
	const onAccent = oklchToHex(
		0.16,
		isAchromatic ? Math.min(origin.c, 0.004) : Math.min(peakChroma * 0.4, 0.05),
		hue
	);
	const darkShadowTone = oklchToHex(
		0.08,
		isAchromatic ? Math.min(origin.c, 0.004) : Math.min(peakChroma * 0.6, 0.07),
		hue
	);
	const glowHue = oklchToHex(
		0.38,
		isAchromatic ? Math.min(origin.c, 0.008) : clamp(peakChroma * 0.78, 0.07, 0.13),
		hue
	);
	const glowSecondaryHue = oklchToHex(
		0.26,
		isAchromatic ? Math.min(origin.c, 0.006) : clamp(peakChroma * 0.55, 0.045, 0.09),
		hue
	);
	const darkCoverHalo = isAchromatic ? withAlpha(scale[300], 0.08) : withAlpha(glowHue, 0.22);

	return {
		source,
		mode,
		scale,
		bg,
		bgSubtle,
		surface,
		surfaceMuted,
		border: 'rgba(255, 255, 255, 0.1)',
		borderStrong: 'rgba(255, 255, 255, 0.2)',
		fg,
		fgSecondary,
		fgMuted,
		accent,
		accentHover,
		onAccent,
		glow: withAlpha(glowHue, 0.22),
		glowSecondary: withAlpha(glowSecondaryHue, 0.1),
		shadow: withAlpha(darkShadowTone, 0.52),
		coverShadow: `0 24px 64px -12px ${withAlpha(darkShadowTone, 0.75)}, 0 12px 36px -12px ${darkCoverHalo}`
	};
}

export function themeToCssVars(theme: TrackTheme): string {
	const entries: Array<[string, string]> = [
		['--bg', theme.bg],
		['--bg-subtle', theme.bgSubtle],
		['--surface', theme.surface],
		['--surface-muted', theme.surfaceMuted],
		['--border', theme.border],
		['--border-strong', theme.borderStrong],
		['--fg', theme.fg],
		['--fg-secondary', theme.fgSecondary],
		['--fg-muted', theme.fgMuted],
		['--accent', theme.accent],
		['--accent-hover', theme.accentHover],
		['--on-accent', theme.onAccent],
		['--glow', theme.glow],
		['--glow-secondary', theme.glowSecondary],
		['--shadow', theme.shadow],
		['--cover-shadow', theme.coverShadow],
		...TONE_STEPS.map((step): [string, string] => [`--tone-${step}`, theme.scale[step]])
	];

	return entries.map(([key, value]) => `${key}: ${value}`).join('; ');
}
