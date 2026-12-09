// The pages above a page, from its address.
import { biomeName, categories, categoryOf, enemies, items, norm, slugOf } from './game';

export type Crumb = { label: string; href?: string };

const groupNames: Record<string, string> = { weapons: 'Weapons', abilities: 'Abilities', armor: 'Armor', consumables: 'Consumables' };
const itemsCrumb: Crumb = { label: 'Items', href: '/items/' };

export function crumbsFor(path: string): Crumb[] {
	const [section, slug] = path.split('/').filter(Boolean);
	if (!section) return [];
	const category = categories.find((c) => c.group === section && c.slug === slug);
	if (category) return [itemsCrumb, { label: groupNames[category.group] }];
	if (!slug) {
		if (section === 'hats' || section === 'pets') return [{ label: 'Cosmetics' }];
		return [];
	}
	if (section === 'items') {
		const def = items.find((d) => slugOf(d) === slug);
		if (!def) return [itemsCrumb];
		const c = categoryOf(def);
		return [itemsCrumb, { label: groupNames[c.group] }, { label: c.label, href: `/${c.group}/${c.slug}/` }];
	}
	if (section === 'enemies') {
		const def = enemies.find((d) => slugOf(d) === slug);
		const enemiesCrumb = { label: 'Enemies', href: '/enemies/' };
		if (!def) return [enemiesCrumb];
		return [enemiesCrumb, { label: biomeName(def.biome), href: `/enemies/#${norm(def.biome) || 'other'}` }];
	}
	if (section === 'classes') return [{ label: 'Classes', href: '/classes/' }];
	if (section === 'guides') return [{ label: 'Guides' }];
	return [];
}
