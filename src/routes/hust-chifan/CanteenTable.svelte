<script lang="ts">
	import { onMount } from 'svelte';
	import { httpClient } from '#lib';

	interface MealTime {
		meal: string;
		start: string;
		end: string;
	}

	interface Canteen {
		name: string;
		times: MealTime[];
	}

	interface CanteenStatus {
		name: string;
		status: string;
	}

	interface Row extends Canteen {
		status: string | null;
	}

	let rows = $state<Row[]>([]);
	let loading = $state(true);
	let error = $state<string | null>(null);

	onMount(async () => {
		try {
			const [list, status] = await Promise.all([
				httpClient.get<{ data: Canteen[] }>('/chifan/canteen'),
				httpClient.get<{ data: CanteenStatus[] }>('/chifan/canteen/status')
			]);
			const statuses = new Map(status.data.map((item) => [item.name, item.status]));

			rows = list.data.map((item) => ({
				...item,
				status: statuses.get(item.name) ?? null
			}));
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to load canteens.';
		} finally {
			loading = false;
		}
	});
</script>

{#if loading}
	<p class="u-muted">Loading…</p>
{:else if error}
	<p class="u-muted">{error}</p>
{:else}
	<div class="dashboard-table-wrap">
		<table>
			<thead>
				<tr>
					<th scope="col">Canteen</th>
					<th scope="col">Hours</th>
					<th scope="col">Status</th>
				</tr>
			</thead>
			<tbody>
				{#each rows as row (row.name)}
					<tr>
						<td>{row.name}</td>
						<td>{row.times.map((time) => `${time.meal} ${time.start}–${time.end}`).join(', ')}</td>
						<td>
							{#if row.status === 'open'}
								<span class="chifan-status--open">Open</span>
							{:else if row.status === 'closed'}
								<span>Closed</span>
							{:else}
								<span class="u-muted">—</span>
							{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}

<style>
	.chifan-status--open {
		color: var(--app-positive);
	}
</style>
