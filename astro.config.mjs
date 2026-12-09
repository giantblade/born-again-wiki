// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

const repo = 'https://github.com/giantblade/born-again-wiki';

const siteUrl = new URL((process.env.SITE_BASE ?? '/').replace(/\/?$/, '/'), process.env.SITE_URL ?? 'https://wiki.bornagain.gg');

export default defineConfig({
	site: siteUrl.origin,
	base: process.env.SITE_BASE ?? '/',
	trailingSlash: 'ignore',
	integrations: [
		starlight({
			title: 'Born Again Wiki',
			description: 'The community wiki for Born Again: items, abilities, classes, enemies and guides, kept in step with the game.',
			logo: { light: './src/assets/logo.png', dark: './src/assets/logo-dark.png', replacesTitle: true },
			favicon: '/favicon.ico',
			// link previews: the site's card (src/pages/og.png.ts); item, enemy and class pages swap in their sprite
			head: [
				{ tag: 'meta', attrs: { property: 'og:image', content: new URL('og.png', siteUrl).href } },
				{ tag: 'meta', attrs: { property: 'og:image:width', content: '1200' } },
				{ tag: 'meta', attrs: { property: 'og:image:height', content: '630' } },
				{ tag: 'meta', attrs: { property: 'og:image:alt', content: 'Born Again Wiki' } },
				{ tag: 'meta', attrs: { name: 'twitter:image', content: new URL('og.png', siteUrl).href } },
			],
			social: [
				{ icon: 'discord', label: 'Discord', href: 'https://discord.gg/bornagain' },
				{ icon: 'github', label: 'GitHub', href: repo },
			],
			editLink: { baseUrl: `${repo}/edit/main/` },
			lastUpdated: true,
			customCss: ['@fontsource/noto-serif/400.css', '@fontsource/noto-serif/700.css', './src/styles/wiki.css'],
			components: { Footer: './src/components/Footer.astro', PageTitle: './src/components/PageTitle.astro', Sidebar: './src/components/Sidebar.astro' },
			sidebar: [
				{ label: 'Classes', link: '/classes/' },
				{ label: 'Enemies', link: '/enemies/' },
				{ label: 'Blessings', link: '/blessings/' },
				{ label: 'All items', link: '/items/' },
				{
					label: 'Weapons',
					items: [
						{ label: 'Swords', link: '/weapons/swords/' },
						{ label: 'Katanas', link: '/weapons/katanas/' },
						{ label: 'Hammers', link: '/weapons/hammers/' },
						{ label: 'Daggers', link: '/weapons/daggers/' },
						{ label: 'Kunai', link: '/weapons/kunai/' },
						{ label: 'Bows', link: '/weapons/bows/' },
						{ label: 'Staves', link: '/weapons/staves/' },
						{ label: 'Tekko', link: '/weapons/tekko/' },
					],
				},
				{
					label: 'Abilities',
					items: [
						{ label: 'Power', link: '/abilities/power/' },
						{ label: 'Agility', link: '/abilities/agility/' },
						{ label: 'Focus', link: '/abilities/focus/' },
						{ label: 'Support', link: '/abilities/support/' },
					],
				},
				{
					label: 'Armor',
					items: [
						{ label: 'Armor', link: '/armor/armor/' },
						{ label: 'Robes', link: '/armor/robes/' },
						{ label: 'Boots', link: '/armor/boots/' },
						{ label: 'Tabi', link: '/armor/tabi/' },
						{ label: 'Accessories', link: '/armor/accessories/' },
					],
				},
				{
					label: 'Consumables',
					items: [
						{ label: 'Food', link: '/consumables/food/' },
						{ label: 'Potions', link: '/consumables/potions/' },
						{ label: 'Crystals', link: '/consumables/crystals/' },
						{ label: 'Spirits', link: '/consumables/spirits/' },
						{ label: 'Bells', link: '/consumables/bells/' },
						{ label: 'Quests', link: '/consumables/quests/' },
						{ label: 'Spawners', link: '/consumables/spawners/' },
						{ label: 'Other items', link: '/consumables/other/' },
					],
				},
				{
					label: 'Cosmetics',
					items: [
						{ label: 'Hats', link: '/hats/' },
						{ label: 'Pets', link: '/pets/' },
					],
				},
				{ label: 'Guides', items: [{ autogenerate: { directory: 'guides' } }] },
				{ label: 'Contributing', link: '/contributing/' },
			],
		}),
	],
});
