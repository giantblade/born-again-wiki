// Synced game definitions (src/data), indexed by id and grouped into sections and categories.

import definitionsJson from '../data/definitions.json';
import stringsJson from '../data/strings.json';
import spritesJson from '../data/sprites.json';
import uiSpritesJson from '../data/ui-sprites.json';
import versionJson from '../data/version.json';
import { list } from './model';

export type Def = Record<string, any> & { class: string; type: string; name: string };

export const definitions = definitionsJson as Def[];
export const strings = stringsJson as Record<string, string>;
/** Screen pixels per game pixel, for every sprite and tooltip. */
export const pixel = 3;
export const sprites = spritesJson as Record<string, { w: number; h: number; frames: number }>;
export const uiSprites = uiSpritesJson as Record<string, { w: number; h: number; border?: number[] }>;
export const contentVersion = versionJson as { version: string; createdAt: string };

const byType = new Map<number, Def>(definitions.map((d) => [parseInt(d.type, 16), d]));

/** By hex id ("0x1c0") or number; undefined if hidden. */
export function get(type: string | number | undefined): Def | undefined {
	if (type === undefined) return undefined;
	const d = byType.get(typeof type === 'number' ? type : parseInt(type, 16));
	return d && !isHidden(d) ? d : undefined;
}

export function text(key: string, fallback = key): string {
	return strings[key] ?? strings[key.toLowerCase()] ?? fallback;
}

/** `slottype.robe` → "Robe" */
export function enumText(prefix: string, value: string | undefined): string {
	if (!value) return '';
	return strings[`${prefix}.${value.toLowerCase()}`] ?? value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
}

export const norm = (value: unknown) => (typeof value === 'string' ? value.toLowerCase() : '');

export const isHidden = (d: Def) =>
	d.unreleased === true ||
	list(d, 'flags').some((f) => ['hide', 'hideworld', 'hideminimap'].includes(norm(f))) ||
	['admin', 'unreleased'].includes(norm(d.rarity));

export function textureOf(d: Def | undefined): string | undefined {
	if (!d) return undefined;
	return list(d, 'textures').find((t) => typeof t === 'string' && sprites[t]);
}

// progression order; the game's enum order is rarityValues in model.ts
export const rarities = ['common', 'uncommon', 'rare', 'epic', 'ancestral', 'mythic', 'exalted', 'limited', 'admin'];
/** Unrecognised values parse as Common. */
export const rarityKey = (r: unknown) => (rarities.includes(norm(r)) ? norm(r) : 'common');
export const rarityIndex = (r: unknown) => rarities.indexOf(rarityKey(r));
export const rarityName = (r: unknown) => text(`rarity.${rarityKey(r)}`);

export const slugify = (name: string) =>
	name
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/['’]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '') || 'unnamed';

function slugsFor(defs: Def[]) {
	const counts = new Map<string, number>();
	for (const d of defs) counts.set(slugify(d.name), (counts.get(slugify(d.name)) ?? 0) + 1);
	return new Map(defs.map((d) => [d, counts.get(slugify(d.name))! > 1 ? `${slugify(d.name)}-${d.type.slice(2)}` : slugify(d.name)]));
}

export type Section = 'items' | 'classes' | 'enemies' | 'blessings' | 'hats' | 'pets';

const visible = (cls: string | string[]) =>
	definitions.filter((d) => (Array.isArray(cls) ? cls.includes(d.class) : d.class === cls) && !isHidden(d) && d.name);

export const items = visible(['item', 'backpack']).filter((d) => d.description || d.slotType);
export const classes = visible('character').sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
export const enemies = visible('enemy').filter((d) => d.stats?.maxHealth || d.attacks?.length);
export const blessings = visible('blessing').sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || a.name.localeCompare(b.name));
export const hats = visible('hat').sort((a, b) => a.name.localeCompare(b.name));
export const pets = visible('pet').sort((a, b) => a.name.localeCompare(b.name));

const slugMaps: Record<Section, Map<Def, string>> = {
	items: slugsFor(items),
	classes: slugsFor(classes),
	enemies: slugsFor(enemies),
	blessings: slugsFor(blessings),
	hats: slugsFor(hats),
	pets: slugsFor(pets),
};
const sectionOf = new Map<Def, Section>();
for (const [section, map] of Object.entries(slugMaps)) for (const d of map.keys()) sectionOf.set(d, section as Section);

export const slugOf = (d: Def) => slugMaps[sectionOf.get(d)!]?.get(d) ?? slugify(d.name);

export function urlOf(d: Def | undefined): string | undefined {
	if (!d || isHidden(d)) return undefined;
	const section = sectionOf.get(d);
	if (!section) return undefined;
	if (section === 'blessings' || section === 'hats' || section === 'pets') return `/${section}/#${slugOf(d)}`;
	return `/${section}/${slugOf(d)}/`;
}

/** A slot type's items, or (match) those its test picks out of the rest. */
export type Category = { group: string; slug: string; label: string; slotTypes: string[]; match?: (d: Def) => boolean };

/** The game's style order (AbilityStyle) and each style's crystal (s_crystalMapping). */
export const crystalTypes: Record<string, string> = { defense: '0x508', finesse: '0x505', focus: '0x504', agility: '0x507', power: '0x503', support: '0x506' };
const usesAction = (d: Def, cls: string) =>
	((d.consumable as { actions?: { class?: string }[] } | undefined)?.actions ?? []).some((a) => a.class === cls);

export const categories: Category[] = [
	{ group: 'weapons', slug: 'swords', label: 'Swords', slotTypes: ['sword'] },
	{ group: 'weapons', slug: 'katanas', label: 'Katanas', slotTypes: ['katana'] },
	{ group: 'weapons', slug: 'hammers', label: 'Hammers', slotTypes: ['hammer'] },
	{ group: 'weapons', slug: 'daggers', label: 'Daggers', slotTypes: ['dagger'] },
	{ group: 'weapons', slug: 'kunai', label: 'Kunai', slotTypes: ['kunai'] },
	{ group: 'weapons', slug: 'bows', label: 'Bows', slotTypes: ['bow'] },
	{ group: 'weapons', slug: 'staves', label: 'Staves', slotTypes: ['staff'] },
	{ group: 'weapons', slug: 'tekko', label: 'Tekko', slotTypes: ['tekko'] },
	{ group: 'abilities', slug: 'power', label: 'Power abilities', slotTypes: ['power'] },
	{ group: 'abilities', slug: 'agility', label: 'Agility abilities', slotTypes: ['agility'] },
	{ group: 'abilities', slug: 'focus', label: 'Focus abilities', slotTypes: ['focus'] },
	{ group: 'abilities', slug: 'support', label: 'Support abilities', slotTypes: ['support'] },
	{ group: 'armor', slug: 'armor', label: 'Armor', slotTypes: ['armor'] },
	{ group: 'armor', slug: 'robes', label: 'Robes', slotTypes: ['robe'] },
	{ group: 'armor', slug: 'boots', label: 'Boots', slotTypes: ['boots'] },
	{ group: 'armor', slug: 'tabi', label: 'Tabi', slotTypes: ['tabi'] },
	{ group: 'armor', slug: 'accessories', label: 'Accessories', slotTypes: ['accessory'] },
	{ group: 'consumables', slug: 'food', label: 'Food', slotTypes: ['food'] },
	{ group: 'consumables', slug: 'potions', label: 'Potions', slotTypes: ['potion'] },
	{ group: 'consumables', slug: 'crystals', label: 'Crystals', slotTypes: [], match: (d) => Object.values(crystalTypes).includes(d.type) },
	{ group: 'consumables', slug: 'spirits', label: 'Spirits', slotTypes: [], match: (d) => usesAction(d, 'experience') },
	{ group: 'consumables', slug: 'bells', label: 'Bells', slotTypes: ['bell'] },
	{ group: 'consumables', slug: 'quests', label: 'Quests', slotTypes: [], match: (d) => usesAction(d, 'quest') },
	{ group: 'consumables', slug: 'spawners', label: 'Spawners', slotTypes: [], match: (d) => usesAction(d, 'spawn') },
	{ group: 'consumables', slug: 'other', label: 'Other items', slotTypes: [] },
];

// an item's category: the one for its slot type, else the first whose test it passes, else Other
export const categoryOf = (d: Def) =>
	categories.find((c) => c.slotTypes.includes(norm(d.slotType))) ??
	categories.find((c) => c.match?.(d)) ??
	categories.find((c) => c.slug === 'other')!;

export function itemsIn(category: Category): Def[] {
	const list = items.filter((d) => categoryOf(d) === category);
	return list.sort((a, b) => (a.level ?? 0) - (b.level ?? 0) || rarityIndex(a.rarity) - rarityIndex(b.rarity) || a.name.localeCompare(b.name));
}

export function classesFor(d: Def): Def[] {
	const slot = norm(d.slotType);
	if (!slot) return [];
	return classes.filter((c) => (c.slotTypes ?? []).some((s: string) => norm(s) === slot));
}

// the overworld's biomes, then the places beyond it (BiomeType's later values), then seasonal events
export const biomes = [
	'grasslands', 'plains', 'dunes', 'jungle', 'swamp', 'isles', 'mountains', 'peaks', 'gorge',
	'kobukinvillage', 'sanctum', 'inferno', 'mannahsfortress', 'cathedral', 'undeadburrows', 'tutorial', 'events',
];
// the places beyond the overworld go by their world's name in the game (world.*)
const worldNames: Record<string, string> = {
	kobukinvillage: 'world.kobukin', sanctum: 'world.sanctum', inferno: 'world.inferno', mannahsfortress: 'world.mannah',
	cathedral: 'world.cathedral', undeadburrows: 'world.ub',
};
export const biomeName = (b: string | undefined) => {
	const key = norm(b);
	if (!key) return 'Elsewhere';
	if (worldNames[key] && strings[worldNames[key]]) return strings[worldNames[key]];
	return strings[`biome.${key}`] ?? key.replace(/^./, (c) => c.toUpperCase());
};

export function enemiesByBiome(): [string, Def[]][] {
	const groups = new Map<string, Def[]>();
	for (const e of enemies) {
		const key = norm(e.biome) || 'other';
		if (!groups.has(key)) groups.set(key, []);
		groups.get(key)!.push(e);
	}
	const order = (k: string) => (biomes.indexOf(k) < 0 ? 99 : biomes.indexOf(k));
	return [...groups.entries()]
		.sort(([a], [b]) => order(a) - order(b))
		.map(([k, list]) => [k, list.sort((a, b) => (a.level ?? 0) - (b.level ?? 0) || a.name.localeCompare(b.name))]);
}
