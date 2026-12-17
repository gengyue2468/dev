<script lang="ts">
	import type { HTMLButtonAttributes } from 'svelte/elements';

	interface Props extends Omit<HTMLButtonAttributes, 'class' | 'onchange'> {
		checked?: boolean;
		onchange?: (checked: boolean) => void;
		class?: string;
	}

	let {
		checked = $bindable(false),
		disabled = false,
		onchange,
		class: className = '',
		...rest
	}: Props = $props();

	function toggle() {
		if (disabled) return;
		checked = !checked;
		onchange?.(checked);
	}
</script>

<button
	type="button"
	role="switch"
	aria-checked={checked}
	{disabled}
	onclick={toggle}
	{...rest}
	class="relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 {checked
		? 'bg-accent'
		: 'bg-line'} {className}"
>
	<span
		class="inline-block size-3 rounded-full bg-white shadow-xs transition-transform {checked
			? 'translate-x-3.5'
			: 'translate-x-0.5'}"
	></span>
</button>
