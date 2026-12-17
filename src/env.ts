import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	API_BASE_URL: {
		public: true,
		schema: (value) => value || 'https://api.gy.run',
		description: 'Base URL for API requests made by httpClient'
	}
});
