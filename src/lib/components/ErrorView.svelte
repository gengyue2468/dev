<script lang="ts">
	export interface ErrorViewLabels {
		notFoundTitle?: string;
		genericTitle?: string;
		notFoundPrefix?: string;
		notFoundSuffix?: string;
		unexpected?: string;
		backHome?: string;
	}

	interface Props {
		status?: number;
		pathname?: string;
		message?: string;
		homeHref?: string;
		labels?: ErrorViewLabels;
	}

	let { status = 404, pathname = '', message, homeHref = '/', labels }: Props = $props();

	const isNotFound = $derived(status === 404);
	const errorLabel = $derived(`HTTP ${status}`);
</script>

<section class="error" aria-labelledby="error-title">
	<h1 id="error-title">
		{isNotFound
			? (labels?.notFoundTitle ?? 'Page not found')
			: (labels?.genericTitle ?? 'Something went wrong')}
	</h1>
	<p class="error-code">{errorLabel}</p>

	{#if isNotFound && pathname}
		<p>
			{labels?.notFoundPrefix ?? 'The page '}
			<code>{pathname}</code>
			{labels?.notFoundSuffix ?? ' could not be found.'}
		</p>
	{:else}
		<p>{message ?? labels?.unexpected ?? 'An unexpected error occurred.'}</p>
	{/if}

	<p><a href={homeHref}>{labels?.backHome ?? 'Back to Home'}</a></p>
</section>

<style>
	.error {
		margin: 0 auto;
		max-width: 44rem;
		padding: 1.5rem 0;
	}

	.error h1 {
		font-size: 1.5rem;
		margin: 0 0 0.25rem;
	}

	.error p {
		margin: 0.5rem 0;
		overflow-wrap: anywhere;
	}

	.error-code {
		color: var(--muted);
		font-size: 0.875rem;
	}
</style>
