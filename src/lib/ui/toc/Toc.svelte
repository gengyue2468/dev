<script lang="ts">
	import { extractHeadings, type TocItem } from './toc.js';

	interface Props {
		/** Container element to scan for h2/h3 headings automatically. */
		container?: HTMLElement | null;
		/** Explicit items (skips DOM scanning when provided). */
		items?: TocItem[];
		/** Reactive key that triggers re-scanning when route content changes. */
		key?: string;
		ariaLabel?: string;
		class?: string;
	}

	let {
		container = null,
		items: explicitItems,
		key = '',
		ariaLabel = 'On this page',
		class: className = ''
	}: Props = $props();

	let scannedItems = $state<TocItem[]>([]);
	let activeId = $state<string>('');
	let listEl = $state<HTMLUListElement | null>(null);
	let indicatorTop = $state(0);
	let indicatorHeight = $state(0);
	let hasIndicator = $state(false);

	const tocItems = $derived(explicitItems ?? scannedItems);

	function findScrollParent(el: HTMLElement | null): HTMLElement | Window {
		let cur = el?.parentElement ?? null;
		while (cur) {
			const style = getComputedStyle(cur);
			if (/(auto|scroll)/.test(style.overflowY) && cur.scrollHeight > cur.clientHeight) {
				return cur;
			}
			cur = cur.parentElement;
		}
		return window;
	}

	$effect(() => {
		void key;
		if (explicitItems) {
			if (explicitItems.length > 0 && !activeId) {
				activeId = explicitItems[0].id;
			}
			return;
		}

		const target = container;
		if (!target) {
			scannedItems = [];
			activeId = '';
			return;
		}

		const next = extractHeadings(target);
		scannedItems = next;
		activeId = next[0]?.id ?? '';
	});

	$effect(() => {
		const list = tocItems;
		const target = container;
		if (list.length === 0) return;

		const scrollParent = findScrollParent(target);
		const headingEls = list
			.map((item) => document.getElementById(item.id))
			.filter((el): el is HTMLElement => el !== null);

		if (headingEls.length === 0) return;

		function updateActive() {
			const parentTop =
				scrollParent instanceof Window ? 0 : scrollParent.getBoundingClientRect().top;
			const offset = parentTop + 96;
			let current = headingEls[0].id;
			for (const el of headingEls) {
				if (el.getBoundingClientRect().top <= offset) {
					current = el.id;
				} else {
					break;
				}
			}
			activeId = current;
		}

		updateActive();
		scrollParent.addEventListener('scroll', updateActive, { passive: true });
		window.addEventListener('resize', updateActive, { passive: true });

		return () => {
			scrollParent.removeEventListener('scroll', updateActive);
			window.removeEventListener('resize', updateActive);
		};
	});

	$effect(() => {
		const id = activeId;
		const ul = listEl;
		if (!ul || !id) {
			hasIndicator = false;
			return;
		}
		const link = ul.querySelector<HTMLElement>(`[data-toc-id="${CSS.escape(id)}"]`);
		if (!link) {
			hasIndicator = false;
			return;
		}
		indicatorTop = link.offsetTop;
		indicatorHeight = link.offsetHeight;
		hasIndicator = true;
	});

	function scrollToHeading(event: MouseEvent, id: string) {
		event.preventDefault();
		const el = document.getElementById(id);
		if (!el) return;
		activeId = id;
		el.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}
</script>

{#if tocItems.length > 0}
	<nav aria-label={ariaLabel} class="relative text-xs {className}">
		<div class="relative border-l border-line-subtle">
			{#if hasIndicator}
				<span
					aria-hidden="true"
					class="pointer-events-none absolute -left-px w-0.5 rounded-full bg-accent transition-[transform,height] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
					style="transform: translateY({indicatorTop}px); height: {indicatorHeight}px;"
				></span>
			{/if}

			<ul bind:this={listEl} class="space-y-0.5">
				{#each tocItems as item (item.id)}
					{@const active = activeId === item.id}
					<li>
						<a
							data-toc-id={item.id}
							href="#{item.id}"
							onclick={(e) => scrollToHeading(e, item.id)}
							aria-current={active ? 'location' : undefined}
							class="block py-1.5 pr-2 leading-snug transition-colors {item.level === 3
								? 'pl-6'
								: 'pl-3.5'} {active
								? 'font-medium text-ink'
								: 'text-ink-muted hover:text-ink-secondary'}"
						>
							{item.label}
						</a>
					</li>
				{/each}
			</ul>
		</div>
	</nav>
{/if}
