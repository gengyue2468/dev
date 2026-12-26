<script lang="ts">
	import home from '#lib/data/home.json';
	import { hrefRoute, isExternalHref } from '#lib/utils/href.js';

	const allProjects = home.groups.flatMap((group) =>
		group.items.map((item) => ({
			...item,
			category: group.category,
			external: isExternalHref(item.href),
			route: hrefRoute(item.href)
		}))
	);

	const allLinks = home.elsewhere.links.map((item) => ({
		...item,
		external: isExternalHref(item.href)
	}));

	const description = `${home.intro.prefix}${home.intro.author.name}${home.intro.suffix}`;

	let query = $state('');

	const filteredProjects = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return allProjects;
		return allProjects.filter((item) =>
			[item.name, item.category, item.note, item.route].some((value) =>
				value.toLowerCase().includes(q)
			)
		);
	});
</script>

<svelte:head>
	<title>Overview / {home.site}</title>
	<meta name="description" content={description} />
</svelte:head>

<div class="dashboard dev-home">
	<h1 class="u-off-screen">Overview</h1>
	<div class="dashboard-columns">
		<div class="dashboard-column">
			<section class="dashboard-card" aria-label="Projects">
				<div class="dev-search">
					<svg
						class="dev-search__icon"
						viewBox="0 0 16 16"
						width="16"
						height="16"
						fill="none"
						stroke="currentColor"
						stroke-width="1.5"
						aria-hidden="true"
					>
						<circle cx="7" cy="7" r="4.5" />
						<path d="m10.5 10.5 3 3" />
					</svg>
					<input
						type="search"
						bind:value={query}
						placeholder="Search projects…"
						aria-label="Search projects"
					/>
				</div>

				<div class="dashboard-table-wrap">
					<table class="dashboard-table dev-projects">
						<thead>
							<tr>
								<th scope="col">Name</th>
								<th scope="col">Category</th>
								<th scope="col">Type</th>
								<th scope="col">Route</th>
							</tr>
						</thead>
						<tbody>
							{#each filteredProjects as item (item.href)}
								<tr>
									<td>
										<a
											href={item.href}
											target={item.external ? '_blank' : undefined}
											rel={item.external ? 'noopener noreferrer' : undefined}
										>
											{item.name}
										</a>
									</td>
									<td class="u-muted">{item.category}</td>
									<td>{item.note}</td>
									<td class="u-muted font-mono">{item.route}</td>
								</tr>
							{:else}
								<tr>
									<td colspan="4" class="dashboard-empty">No matching projects.</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</section>
		</div>

		<div class="dashboard-column">
			<section class="dashboard-card" aria-labelledby="elsewhere-title">
				<h2 id="elsewhere-title" class="dashboard-card__title">{home.elsewhere.title}</h2>

				<ul class="elsewhere-links">
					{#each allLinks as item (item.href)}
						<li>
							<a
								href={item.href}
								target={item.external ? '_blank' : undefined}
								rel={item.external ? 'noopener noreferrer' : undefined}
							>
								{item.name}
							</a>
						</li>
					{/each}
				</ul>
			</section>
		</div>
	</div>
</div>
