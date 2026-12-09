import { classesFor, rarityName, type Def } from './game';
import { actionClass, actions, archetypeOf, attack, attackRange, bool, field, flatten, list, maxRange, num, statKeys, statNames, statTypes } from './model';

export const slotOf = (d: Def) => String(field(d, 'slotType') ?? 'general').toLowerCase();

export function statBonuses(d: Def): { stat: string; name: string; value: number }[] {
	const stats = field(d, 'stats');
	return statTypes.map((s) => ({ stat: s, name: statNames[s], value: num(stats, statKeys[s]) })).filter((x) => x.value !== 0);
}

export function basicDamage(d: Def): [number, number] | undefined {
	if (archetypeOf(slotOf(d)) !== 'weapon') return undefined;
	const attacks = list(d, 'attacks');
	let min = Infinity, max = -Infinity;
	for (const a of flatten(list(d, 'basicCycle').flatMap((c) => actions(c)))) {
		if (actionClass(a) !== 'attack') continue;
		const at = attack(attacks[num(a, 'index')]);
		if (!at || at.maxDamage <= 0) continue;
		min = Math.min(min, at.minDamage);
		max = Math.max(max, at.maxDamage);
	}
	return max > 0 ? [min, max] : undefined;
}

/** A weapon's basic attack range, as its tooltip gives it. */
export function basicRange(d: Def): number | undefined {
	if (archetypeOf(slotOf(d)) !== 'weapon') return undefined;
	const attacks = list(d, 'attacks');
	let max = 0;
	for (const a of flatten(list(d, 'basicCycle').flatMap((c) => actions(c)))) {
		if (actionClass(a) !== 'attack' || !bool(a, 'tooltip', true)) continue;
		const at = attack(attacks[num(a, 'index')]);
		if (!at) continue;
		const range = attackRange(at, a) + (at.origin === 'target' ? maxRange(a) : 0);
		max = Math.max(max, range + at.radius);
	}
	return max > 0 ? Math.round(max * 100) / 100 : undefined;
}

export function ability(d: Def): { name: string; cooldown: number } | undefined {
	const a = field(d, 'ability');
	if (!a || typeof a !== 'object' || !Object.keys(a).length) return undefined;
	return { name: String(field(a, 'name') ?? '(unset)'), cooldown: num(a, 'cooldown', 100) / 1000 };
}

export function summary(d: Def) {
	return {
		rarity: rarityName(d.rarity),
		stats: statBonuses(d),
		damage: basicDamage(d),
		range: basicRange(d),
		ability: ability(d),
		classes: classesFor(d),
		tradable: field(d, 'tradable') !== false,
	};
}
