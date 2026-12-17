<script lang="ts">
	import { page } from '$app/state';
	import home from '#lib/data/home.json';
	import ErrorView from '#lib/patterns/error-view/ErrorView.svelte';

	const status = $derived(page.status);
</script>

<svelte:head>
	<title>{status} / {home.site}</title>
</svelte:head>

<div class="flex flex-1 items-center justify-center px-6">
	<ErrorView
		{status}
		pathname={page.url.pathname}
		message={page.error?.message}
		labels={{
			notFoundTitle: 'Not found',
			genericTitle: 'Error',
			notFoundPrefix: 'Route ',
			notFoundSuffix: ' does not exist.',
			unexpected: 'Something interrupted this request.',
			backHome: 'Back to index'
		}}
	/>
</div>
