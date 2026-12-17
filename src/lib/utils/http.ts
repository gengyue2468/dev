import { API_BASE_URL } from '$app/env/public';
import axios, {
	AxiosHeaders,
	isAxiosError,
	isCancel,
	type AxiosInstance,
	type AxiosRequestConfig,
	type CreateAxiosDefaults
} from 'axios';

export type AuthTokenProvider = () =>
	| string
	| null
	| undefined
	| Promise<string | null | undefined>;
export type HttpErrorHandler = (error: HttpError) => void;

export interface HttpErrorOptions {
	status?: number;
	code?: string;
	data?: unknown;
	cause?: unknown;
	isCanceled?: boolean;
	isTimeout?: boolean;
	isNetworkError?: boolean;
}

export class HttpError extends Error {
	readonly status?: number;
	readonly code?: string;
	readonly data?: unknown;
	readonly isCanceled: boolean;
	readonly isTimeout: boolean;
	readonly isNetworkError: boolean;

	constructor(message: string, options: HttpErrorOptions = {}) {
		super(message, { cause: options.cause });
		this.name = 'HttpError';
		this.status = options.status;
		this.code = options.code;
		this.data = options.data;
		this.isCanceled = options.isCanceled ?? false;
		this.isTimeout = options.isTimeout ?? false;
		this.isNetworkError = options.isNetworkError ?? false;
	}
}

export function isHttpError(error: unknown): error is HttpError {
	return error instanceof HttpError;
}

function extractErrorMessage(data: unknown): string | undefined {
	if (typeof data === 'string' && data.trim().length > 0) {
		return data.trim();
	}

	if (typeof data !== 'object' || data === null) {
		return undefined;
	}

	for (const key of ['message', 'error', 'detail'] as const) {
		if (key in data) {
			const value = (data as Record<string, unknown>)[key];
			if (typeof value === 'string' && value.trim().length > 0) {
				return value.trim();
			}
		}
	}

	return undefined;
}

function normalizeError(error: unknown): HttpError {
	if (error instanceof HttpError) {
		return error;
	}

	if (isCancel(error)) {
		return new HttpError(error instanceof Error ? error.message : 'Request canceled', {
			code: 'ERR_CANCELED',
			cause: error,
			isCanceled: true
		});
	}

	if (isAxiosError<unknown>(error)) {
		const status = error.response?.status;
		const data = error.response?.data;
		const code = error.code;
		const isTimeout = code === 'ECONNABORTED' || code === 'ETIMEDOUT';
		const isNetworkError = !error.response && !isTimeout;

		const message =
			extractErrorMessage(data) ??
			(isTimeout
				? 'Request timeout'
				: isNetworkError
					? 'Network error'
					: error.message || 'Request failed');

		return new HttpError(message, {
			status,
			code,
			data,
			cause: error,
			isTimeout,
			isNetworkError
		});
	}

	return new HttpError(error instanceof Error ? error.message : 'Unknown request error', {
		cause: error
	});
}

export interface HttpClient {
	readonly instance: AxiosInstance;
	setAuthTokenProvider(provider: AuthTokenProvider | null): void;
	onError(handler: HttpErrorHandler): () => void;
	request<T = unknown, D = unknown>(config: AxiosRequestConfig<D>): Promise<T>;
	get<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<T>;
	delete<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<T>;
	post<T = unknown, D = unknown>(url: string, data?: D, config?: AxiosRequestConfig<D>): Promise<T>;
	put<T = unknown, D = unknown>(url: string, data?: D, config?: AxiosRequestConfig<D>): Promise<T>;
	patch<T = unknown, D = unknown>(
		url: string,
		data?: D,
		config?: AxiosRequestConfig<D>
	): Promise<T>;
}

export function createHttpClient(config: CreateAxiosDefaults = {}): HttpClient {
	let authTokenProvider: AuthTokenProvider | null = null;
	const errorHandlers = new Set<HttpErrorHandler>();

	const instance = axios.create({
		baseURL: import.meta.env.DEV ? '/api' : API_BASE_URL,
		timeout: 15_000,
		...config,
		headers: {
			Accept: 'application/json',
			...config.headers
		}
	});

	instance.interceptors.request.use(async (requestConfig) => {
		if (authTokenProvider) {
			const token = await authTokenProvider();
			if (token) {
				const headers = AxiosHeaders.from(requestConfig.headers);
				if (!headers.has('Authorization')) {
					headers.set('Authorization', `Bearer ${token}`);
				}
				requestConfig.headers = headers;
			}
		}

		return requestConfig;
	});

	instance.interceptors.response.use(
		(response) => response,
		(error: unknown) => {
			const httpError = normalizeError(error);
			for (const handler of errorHandlers) {
				handler(httpError);
			}
			return Promise.reject(httpError);
		}
	);

	return {
		instance,

		setAuthTokenProvider(provider) {
			authTokenProvider = provider;
		},

		onError(handler) {
			errorHandlers.add(handler);
			return () => {
				errorHandlers.delete(handler);
			};
		},

		async request<T = unknown, D = unknown>(requestConfig: AxiosRequestConfig<D>): Promise<T> {
			const response = await instance.request<T, { data: T }, D>(requestConfig);
			return response.data;
		},

		async get<T = unknown>(url: string, requestConfig?: AxiosRequestConfig): Promise<T> {
			const response = await instance.get<T>(url, requestConfig);
			return response.data;
		},

		async delete<T = unknown>(url: string, requestConfig?: AxiosRequestConfig): Promise<T> {
			const response = await instance.delete<T>(url, requestConfig);
			return response.data;
		},

		async post<T = unknown, D = unknown>(
			url: string,
			data?: D,
			requestConfig?: AxiosRequestConfig<D>
		): Promise<T> {
			const response = await instance.post<T>(url, data, requestConfig);
			return response.data;
		},

		async put<T = unknown, D = unknown>(
			url: string,
			data?: D,
			requestConfig?: AxiosRequestConfig<D>
		): Promise<T> {
			const response = await instance.put<T>(url, data, requestConfig);
			return response.data;
		},

		async patch<T = unknown, D = unknown>(
			url: string,
			data?: D,
			requestConfig?: AxiosRequestConfig<D>
		): Promise<T> {
			const response = await instance.patch<T>(url, data, requestConfig);
			return response.data;
		}
	};
}

export const httpClient = createHttpClient();
