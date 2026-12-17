<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		padding?: 'none' | 'sm' | 'md';
		class?: string;
		header?: Snippet;
		children?: Snippet;
	}

	let { padding = 'md', class: className = '', header, children }: Props = $props();

	const padClass = $derived(padding === 'none' ? '' : padding === 'sm' ? 'p-3' : 'p-4');
</script>

<div class="overflow-hidden rounded-md border border-line-subtle bg-surface {className}">
	{#if header}
		<div class="border-b border-line-subtle px-4 py-2.5">
			{@render header()}
		</div>
	{/if}
	<div class={padClass}>
		{@render children?.()}
	</div>
</div>
