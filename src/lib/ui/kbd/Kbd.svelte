<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		class?: string;
		children?: Snippet;
	}

	let { class: className = '', children }: Props = $props();
</script>

<kbd
	class="inline-flex shrink-0 items-center rounded-sm bg-surface-hover px-1.5 py-0.5 font-mono text-[10.5px] leading-none text-ink-muted {className}"
>
	{@render children?.()}
</kbd>
