<script lang="ts">
	import { page } from '$app/state';
	import { Popover } from 'bits-ui';
	import { Check, Link2 } from 'svelte-radix';
	import Button from '../../ui/button/Button.svelte';
	import Icon from '../../ui/icon/Icon.svelte';
	import type { UiIconName } from '../../ui/icon/icons.js';
	import Input from '../../ui/input/Input.svelte';
	import Tooltip from '../../ui/tooltip/Tooltip.svelte';
	import { CopyState } from '../../utils/clipboard.svelte.js';
	import { scaleFadeTransition } from '../../utils/motion.js';

	export interface SharePopoverLabels {
		share?: string;
		sharePage?: string;
		shareUrl?: string;
		copyLink?: string;
		copied?: string;
		email?: string;
	}

	interface Props {
		pageTitle: string;
		siteTitle?: string;
		url?: string;
		labels?: SharePopoverLabels;
	}

	let { pageTitle, siteTitle = '', url, labels }: Props = $props();

	let open = $state(false);
	const clipboard = new CopyState();
	const copied = $derived(clipboard.copied);

	const shareUrl = $derived(url ?? page.url.href);
	const shareText = $derived(
		!siteTitle || pageTitle === siteTitle ? pageTitle : `${pageTitle} / ${siteTitle}`
	);

	function popoverTransition(node: Element, params: { duration?: number } = {}) {
		return scaleFadeTransition(node, { duration: params.duration ?? 150, y: -4, scale: 0.96 });
	}

	function copyUrl() {
		void clipboard.copy(shareUrl);
	}

	const socialLinks = $derived<Array<{ id: UiIconName; label: string; href: string }>>([
		{
			id: 'x',
			label: 'X',
			href: `https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`
		},
		{
			id: 'telegram',
			label: 'Telegram',
			href: `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`
		},
		{
			id: 'linkedin',
			label: 'LinkedIn',
			href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`
		},
		{
			id: 'email',
			label: labels?.email ?? 'Email',
			href: `mailto:?subject=${encodeURIComponent(shareText)}&body=${encodeURIComponent(shareUrl)}`
		}
	]);
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -->
<Popover.Root bind:open>
	<Tooltip text={labels?.share ?? 'Share'} side="bottom">
		{#snippet trigger({ props: tipProps })}
			<Popover.Trigger
				{...tipProps}
				type="button"
				aria-label={labels?.share ?? 'Share'}
				class="flex size-6 items-center justify-center rounded transition-colors active:scale-95 {open
					? 'bg-surface-active text-ink'
					: 'text-ink-secondary hover:bg-surface-hover hover:text-ink'}"
			>
				<svg
					viewBox="0 0 16 16"
					fill="none"
					stroke="currentColor"
					stroke-width="1.4"
					stroke-linecap="round"
					stroke-linejoin="round"
					class="size-3.5"
					aria-hidden="true"
				>
					<path d="M8 2.25v7.25" />
					<path d="M5.25 4.75 8 2l2.75 2.75" />
					<path d="M3.25 8.5v4a1.25 1.25 0 0 0 1.25 1.25h7a1.25 1.25 0 0 0 1.25-1.25v-4" />
				</svg>
			</Popover.Trigger>
		{/snippet}
	</Tooltip>

	<Popover.Portal>
		<Popover.Content forceMount side="bottom" align="end" sideOffset={6}>
			{#snippet child({ wrapperProps, props, open: isOpen })}
				{#if isOpen}
					<div
						{...wrapperProps}
						style="{typeof wrapperProps.style === 'string' ? wrapperProps.style : ''}; z-index: 60;"
					>
						<div
							{...props}
							in:popoverTransition|global={{ duration: 150 }}
							out:popoverTransition={{ duration: 110 }}
							class="w-[330px] max-w-[calc(100vw-1.5rem)] space-y-3 rounded-md border border-line bg-surface-elevated p-3.5 text-ink outline-none"
							style="box-shadow: var(--shadow-popover);"
						>
							<p class="text-center text-[13px] font-semibold tracking-tight text-ink">
								{labels?.sharePage ?? 'Share this page'}
							</p>

							<div class="flex items-center gap-2">
								<Input
									readonly
									value={shareUrl}
									aria-label={labels?.shareUrl ?? 'Share URL'}
									onclick={(e: MouseEvent & { currentTarget: HTMLInputElement }) => {
										e.currentTarget.select();
									}}
									class="text-ink-secondary tabular-nums"
								/>
								<Button variant="accent" size="md" onclick={copyUrl}>
									{#if copied}
										<Check class="size-3.5" />
										<span>{labels?.copied ?? 'Copied'}</span>
									{:else}
										<Link2 class="size-3.5" />
										<span>{labels?.copyLink ?? 'Copy link'}</span>
									{/if}
								</Button>
							</div>

							<div class="flex items-center justify-center gap-2">
								{#each socialLinks as item (item.id)}
									<Tooltip text={item.label} side="bottom">
										{#snippet trigger({ props: tipProps })}
											<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
											<a
												{...tipProps}
												href={item.href}
												target={item.id === 'email' ? undefined : '_blank'}
												rel={item.id === 'email' ? undefined : 'noopener noreferrer'}
												aria-label={item.label}
												class="flex size-8 items-center justify-center rounded-full border border-line-subtle bg-surface-secondary/70 text-ink-secondary transition-colors hover:bg-surface-hover hover:text-ink active:scale-95"
											>
												<Icon name={item.id} class="size-3.5" />
											</a>
										{/snippet}
									</Tooltip>
								{/each}
							</div>
						</div>
					</div>
				{/if}
			{/snippet}
		</Popover.Content>
	</Popover.Portal>
</Popover.Root>
