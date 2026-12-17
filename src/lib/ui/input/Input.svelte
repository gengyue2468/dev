<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';

	interface Props extends Omit<HTMLInputAttributes, 'size' | 'value' | 'class'> {
		value?: string;
		size?: 'sm' | 'md';
		ref?: HTMLInputElement | null;
		class?: string;
	}

	let {
		value = $bindable(''),
		size = 'md',
		ref = $bindable(null),
		class: className = '',
		...rest
	}: Props = $props();

	const sizeClass = $derived(size === 'sm' ? 'h-7 px-2 text-xs' : 'h-8 px-2.5 text-xs');
</script>

<input
	bind:this={ref}
	bind:value
	{...rest}
	class="w-full min-w-0 rounded border border-line bg-surface text-ink transition-[border-color,box-shadow] outline-none placeholder:text-ink-muted focus:border-accent focus:ring-1 focus:ring-accent disabled:cursor-not-allowed disabled:opacity-50 {sizeClass} {className}"
/>
