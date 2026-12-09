// Enemy drops from src/data/drops.json (scripts/drops.ts), without chances.

import dropsJson from '../data/drops.json';
import { definitions, enemies, get, isHidden, items, rarityKey, type Def } from './game';
import { archetypeOf, field, num } from './model';

type Node = {
	items?: string[];
	rarity?: string;
	hats?: string[];
	upgrade?: number;
	archetypes?: string[];
	standard?: number;
	all?: Node[];
	first?: Node[];
	oneOf?: Node[];
	topShare?: number;
};

export type Drop = {
	kind: 'items' | 'rarity' | 'hats' | 'upgrade';
	items: Def[];
	/** Pool name, enemy side: "Any Mythic equipment". */
	label?: string;
	/** Pool name, item side: "a tier 2 upgrade for your class". */
	itemLabel?: string;
	/** For a tier group: its tier. */
	tier?: number;
	/** Inside a Threshold: needs 100% contribution. */
	topDamage: boolean;
};

const tables = dropsJson as Record<string, Node[]>;

const slotOf = (d: Def) => String(field(d, 'slotType') ?? 'general').toLowerCase();
const archetypeNames: Record<string, string> = { weapon: 'weapon', armor: 'armor', ability: 'ability', boot: 'boots', accessory: 'accessory' };
const list = (words: string[]) => (words.length <= 1 ? words.join('') : `${words.slice(0, -1).join(', ')} or ${words.at(-1)}`);

/** ItemDefinition.Tier. */
const tierOf = (d: Def) => (['common', 'uncommon', 'epic'].includes(rarityKey(d.rarity)) ? Math.trunc(num(d, 'level') / 5) : -1);

const archetypeOrder = ['weapon', 'ability', 'armor', 'boot', 'accessory'];

/** A set of one tier's gear (StandardEquipment and the like) as a group: "A tier 7 weapon or armor". */
function tierGroup(defs: Def[]): { label: string; tier: number } | undefined {
	if (defs.length < 6) return undefined;
	const tier = tierOf(defs[0]);
	if (tier < 0 || defs.some((d) => tierOf(d) !== tier)) return undefined;
	const kinds = archetypeOrder.filter((a) => defs.some((d) => archetypeOf(slotOf(d)) === a));
	if (!kinds.length) return undefined;
	return { label: `A tier ${tier} ${list(kinds.map((a) => archetypeNames[a] ?? a))}`, tier };
}

function leaves(node: Node, topDamage: boolean, out: Drop[]) {
	const top = topDamage || node.topShare !== undefined;
	for (const key of ['all', 'first', 'oneOf'] as const) {
		if (node[key]) for (const child of node[key]!) leaves(child, top, out);
	}
	if (node.items) {
		const defs = node.items.map((t) => get(t)).filter((d): d is Def => !!d);
		if (defs.length) out.push({ kind: 'items', items: defs, ...tierGroup(defs), topDamage: top });
	}
	if (node.rarity) {
		const rarity = node.rarity.toLowerCase();
		out.push({
			kind: 'rarity',
			items: items.filter((d) => rarityKey(d.rarity) === rarity && archetypeOf(slotOf(d)) !== 'none'),
			label: `Any ${node.rarity} equipment`,
			itemLabel: `any ${node.rarity} equipment`,
			topDamage: top,
		});
	}
	if (node.hats) {
		const rarities = node.hats.map((r) => r.toLowerCase());
		out.push({
			kind: 'hats',
			items: definitions.filter((d) => d.class === 'hat' && !isHidden(d) && field(d, 'tradable') !== false && rarities.includes(rarityKey(d.rarity))),
			label: `Any ${list(node.hats)} hat`,
			itemLabel: `any ${list(node.hats)} hat`,
			topDamage: top,
		});
	}
	const tier = node.upgrade ?? node.standard;
	if (tier !== undefined) {
		const archetypes = [...new Set((node.archetypes ?? ['Weapon', 'Armor', 'Boot', 'Ability', 'Accessory']).map((a) => a.toLowerCase()))];
		out.push({
			kind: 'upgrade',
			items: items.filter((d) => archetypes.includes(archetypeOf(slotOf(d))) && tierOf(d) === tier),
			label: `A tier ${tier} ${list(archetypes.map((a) => archetypeNames[a] ?? a))} for your class`,
			tier,
			itemLabel: `a tier ${tier} upgrade for your class`,
			topDamage: top,
		});
	}
}

const byEnemy = new Map<Def, Drop[]>();
for (const enemy of enemies) {
	const nodes = tables[enemy.type.toLowerCase()] ?? tables[`0x${parseInt(enemy.type, 16).toString(16)}`];
	if (!nodes) continue;
	const out: Drop[] = [];
	for (const node of nodes) leaves(node, false, out);
	const kept = out.filter((d) => d.items.length);
	if (kept.length) byEnemy.set(enemy, kept);
}

export const dropsOf = (enemy: Def): Drop[] => byEnemy.get(enemy) ?? [];

export function sourcesOf(item: Def): { enemy: Def; pool?: string }[] {
	const out: { enemy: Def; pool?: string }[] = [];
	for (const [enemy, drops] of byEnemy) {
		const named = drops.filter((d) => d.kind === 'items' && d.items.includes(item));
		const pooled = drops.filter((d) => d.kind !== 'items' && d.items.includes(item));
		if (named.length) out.push({ enemy });
		else if (pooled.length) out.push({ enemy, pool: pooled[0].itemLabel });
	}
	return out.sort((a, b) => Number(!!a.pool) - Number(!!b.pool) || num(a.enemy, 'level') - num(b.enemy, 'level') || a.enemy.name.localeCompare(b.enemy.name));
}

export const hasDrops = byEnemy.size > 0;
