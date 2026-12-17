<script lang="ts">
	import type { Snippet } from 'svelte';

	export type BadgeTone = 'default' | 'accent' | 'ok' | 'warn' | 'error';

	interface Props {
		tone?: BadgeTone;
		class?: string;
		children?: Snippet;
	}

	let { tone = 'default', class: className = '', children }: Props = $props();

	const TONE_CLASSES: Record<BadgeTone, string> = {
		default: 'border-line-subtle bg-surface-secondary text-ink-secondary',
		accent: 'border-transparent bg-accent-soft text-accent',
		ok: 'border-transparent bg-status-ok-bg text-status-ok',
		warn: 'border-transparent bg-status-warn-bg text-status-warn',
		error: 'border-transparent bg-status-error-bg text-status-error'
	};
</script>

<span
	class="inline-flex h-5 items-center gap-1 rounded border px-1.5 text-[11px] font-medium whitespace-nowrap {TONE_CLASSES[tone]} {className}"
>
	{@render children?.()}
</span>
