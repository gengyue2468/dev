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
</script>

<svelte:head>
	<title>Overview / {home.site}</title>
	<meta name="description" content={description} />
</svelte:head>

<div class="home">
	<h1 class="u-off-screen">Overview</h1>

	<section aria-label="Projects">
		<div class="table-wrap">
			<table class="projects-table">
				<thead>
					<tr>
						<th scope="col">Name</th>
						<th scope="col">Category</th>
						<th scope="col">Route</th>
					</tr>
				</thead>
				<tbody>
					{#each allProjects as item (item.href)}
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
							<td class="u-muted font-mono">{item.route}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>

	<section aria-labelledby="elsewhere-title">
		<h2 id="elsewhere-title">{home.elsewhere.title}</h2>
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
