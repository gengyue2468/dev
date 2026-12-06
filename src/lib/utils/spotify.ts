import { httpClient } from './http';

export interface SpotifyTrack {
	trackId: string;
	url: string;
	embedUrl: string;
	title: string;
	image: string;
	dominantColor: string | null;
	artists: string[];
	durationMs: number | null;
	releaseDate: string | null;
	previewUrl: string | null;
}

export interface ResolveSpotifyOptions {
	preview?: boolean;
}

const SPOTIFY_TRACK_URI_RE = /^spotify:track:([A-Za-z0-9]{22})$/;
const SPOTIFY_TRACK_ID_RE = /^[A-Za-z0-9]{22}$/;
const SPOTIFY_TRACK_PATH_RE = /^\/(?:intl-[a-z-]+\/)?track\/([A-Za-z0-9]{22})(?:\/.*)?$/;

export function normalizeSpotifyTrackUrl(input: string): string {
	const trimmed = input.trim();
	if (!trimmed) {
		return '';
	}

	const uriMatch = SPOTIFY_TRACK_URI_RE.exec(trimmed);
	if (uriMatch) {
		return `https://open.spotify.com/track/${uriMatch[1]}`;
	}

	if (SPOTIFY_TRACK_ID_RE.test(trimmed)) {
		return `https://open.spotify.com/track/${trimmed}`;
	}

	try {
		const parsed = new URL(trimmed);
		if (parsed.hostname === 'open.spotify.com') {
			const pathMatch = SPOTIFY_TRACK_PATH_RE.exec(parsed.pathname);
			if (pathMatch) {
				return `https://open.spotify.com/track/${pathMatch[1]}`;
			}
		}
	} catch {
		// Return original input so the backend returns its validation message.
	}

	return trimmed;
}

export async function resolveSpotifyTrack(
	url: string,
	options: ResolveSpotifyOptions = {}
): Promise<SpotifyTrack> {
	const normalizedUrl = normalizeSpotifyTrackUrl(url);
	const preview = options.preview ?? true;

	return httpClient.get<SpotifyTrack>('/api/spotify/resolve', {
		params: {
			url: normalizedUrl,
			...(preview ? { preview: true } : {})
		}
	});
}

export function formatDurationMs(durationMs: number | null): string | null {
	if (durationMs === null || !Number.isFinite(durationMs) || durationMs < 0) {
		return null;
	}

	const totalSeconds = Math.floor(durationMs / 1000);
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function formatSeconds(seconds: number): string {
	if (!Number.isFinite(seconds) || seconds < 0) {
		return '0:00';
	}

	const whole = Math.floor(seconds);
	const minutes = Math.floor(whole / 60);
	const secs = whole % 60;
	return `${minutes}:${String(secs).padStart(2, '0')}`;
}

export function getAmbientColor(hex: string | null): string {
	if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) {
		return '#1db954';
	}

	return hex;
}
