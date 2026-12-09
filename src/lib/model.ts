// Definition JSON parsing, matching the game's model JsonDataNode:
//  - keys are case-insensitive
//  - lists are looked up as name.trimEnd('s'), name, name+'s', name+'es'; a single value is a one-element list
//  - enums are names in any case; unparsable values keep the default
//  - action lists are stable-sorted: attack, force, move, heal, statusEffect, delayed (by duration), others

export type Obj = Record<string, any>;

export function field(o: Obj | undefined, name: string): any {
	if (!o || typeof o !== 'object') return undefined;
	if (name in o) return o[name];
	const lower = name.toLowerCase();
	for (const k of Object.keys(o)) if (k.toLowerCase() === lower) return o[k];
	return undefined;
}

export function num(o: Obj | undefined, name: string, fallback = 0): number {
	const v = field(o, name);
	if (v === undefined || v === null || v === '') return fallback;
	const n = typeof v === 'string' && /^0x/i.test(v) ? parseInt(v, 16) : Number(v);
	return Number.isFinite(n) ? n : fallback;
}

export function bool(o: Obj | undefined, name: string, fallback = false): boolean {
	const v = field(o, name);
	if (typeof v === 'boolean') return v;
	if (typeof v === 'string' && /^(true|false)$/i.test(v)) return v.toLowerCase() === 'true';
	return fallback;
}

export function list(o: Obj | undefined, name: string): any[] {
	if (!o) return [];
	for (const key of [name.replace(/s+$/, ''), name, name + 's', name + 'es']) {
		const v = field(o, key);
		if (v === undefined || v === null) continue;
		return Array.isArray(v) ? v : [v];
	}
	return [];
}

export function enumOf<T extends string>(o: Obj | undefined, name: string, allowed: readonly T[], fallback: T): T {
	const v = field(o, name);
	if (typeof v !== 'string') return fallback;
	const lower = v.toLowerCase();
	return (allowed as readonly string[]).includes(lower) ? (lower as T) : fallback;
}

export const statTypes = ['defense', 'dexterity', 'maxhealth', 'speed', 'strength', 'vigor'] as const;
export const statKeys: Record<string, string> = {
	defense: 'defense', dexterity: 'dexterity', maxhealth: 'maxHealth', speed: 'speed', strength: 'strength', vigor: 'vigor',
};
export const statNames: Record<string, string> = {
	defense: 'Defense', dexterity: 'Dexterity', maxhealth: 'Health', speed: 'Speed', strength: 'Strength', vigor: 'Vigor',
};
export const statIcons: Record<string, string> = {
	defense: 'menu-ui-stat-def', dexterity: 'menu-ui-stat-dex', maxhealth: 'menu-ui-stat-health',
	speed: 'menu-ui-stat-spd', strength: 'menu-ui-stat-str', vigor: 'menu-ui-stat-vig',
};

export const slotTypes = [
	'sword', 'katana', 'staff', 'dagger', 'armor', 'accessory', 'boots', 'tool', 'general', 'robe', 'tekko', 'food', 'tabi',
	'potion', 'hammer', 'bow', 'kunai', 'blessing', 'agility', 'power', 'focus', 'support', 'key', 'bell',
] as const;
export type SlotType = (typeof slotTypes)[number];

export type Archetype = 'none' | 'weapon' | 'armor' | 'ability' | 'boot' | 'accessory';
export function archetypeOf(slot: string): Archetype {
	if (['katana', 'sword', 'staff', 'dagger', 'hammer', 'bow', 'kunai', 'tekko', 'tool'].includes(slot)) return 'weapon';
	if (['armor', 'robe'].includes(slot)) return 'armor';
	if (['power', 'focus', 'agility', 'support'].includes(slot)) return 'ability';
	if (['boots', 'tabi'].includes(slot)) return 'boot';
	if (slot === 'accessory') return 'accessory';
	return 'none';
}

export const rarityValues = ['common', 'uncommon', 'limited', 'admin', 'rare', 'epic', 'ancestral', 'mythic', 'exalted', 'unreleased'] as const;
export type Rarity = (typeof rarityValues)[number];
/** Rarity enum values, used by "rarity ≥ Limited" comparisons. */
export const rarityNumber: Record<Rarity, number> = {
	common: 0, uncommon: 1, limited: 2, admin: 3, rare: 4, epic: 5, ancestral: 6, mythic: 7, exalted: 8, unreleased: 100,
};

export const abilityStyles = ['none', 'defense', 'finesse', 'focus', 'agility', 'power', 'support'] as const;

export const statusEffects = [
	'none', 'stunned', 'slowed', 'speedy', 'speedy2', 'speedy3', 'armored', 'armored2', 'armored3', 'empowered', 'empowered2',
	'empowered3', 'healing', 'healing2', 'healing3', 'vulnerable', 'charmed', 'fury', 'fury2', 'fury3', 'invulnerable',
	'invisible', 'rooted', 'exhausted', 'invincible', 'inactive', 'poisoned', 'dazed', 'burning', 'bleeding', 'frenzy',
	'knockback', 'fishing', 'stealth',
] as const;
export const beneficialEffects = new Set([
	'armored', 'armored2', 'armored3', 'empowered', 'empowered2', 'empowered3', 'fury', 'fury2', 'fury3', 'healing', 'healing2',
	'healing3', 'invulnerable', 'speedy', 'speedy2', 'speedy3', 'invisible', 'stealth', 'frenzy',
]);

export const triggerEvents = [
	...statusEffects,
	'abilityweapon', 'abilityarmor', 'abilityability', 'abilityboots', 'killedenemy', 'bosshit', 'foodconsumed', 'jump', 'land',
	'dot', 'criticalstrike', 'block', 'crowdcontrol', 'truedamage', 'heal', 'shield',
] as const;

const actionOrder = (a: Obj) => {
	switch (String(field(a, 'class') ?? '').toLowerCase()) {
		case 'attack': return 0;
		case 'force': return 1;
		case 'move': return 2;
		case 'heal': return 3;
		case 'statuseffect': return 4;
		case 'delayed': return 5 + num(a, 'duration') / 100000;
		default: return 100;
	}
};

export function actions(o: Obj | undefined, name = 'actions'): Obj[] {
	return list(o, name)
		.filter((a) => a && typeof a === 'object')
		.map((a, i) => [a, i] as const)
		.sort(([a, i], [b, j]) => actionOrder(a) - actionOrder(b) || i - j)
		.map(([a]) => a);
}

export const actionClass = (a: Obj) => String(field(a, 'class') ?? '').toLowerCase();

/** GameActionExtensions.Flatten */
export function flatten(list: Obj[]): Obj[] {
	return list.flatMap((a) => (actionClass(a) === 'delayed' ? flatten(actions(a)) : [a]));
}

export const minRange = (a: Obj) => num(a, 'minRange', num(a, 'range'));
export const maxRange = (a: Obj) => num(a, 'maxRange', num(a, 'range'));

/** AttackDescriptor with the game's defaults applied. */
export type Attack = {
	raw: Obj;
	type: 'slash' | 'projectile' | 'bomb' | 'aoe' | 'laser';
	minDamage: number;
	maxDamage: number;
	armorDamage: number;
	hitCount: number;
	count: number;
	tooltipCount: number | undefined;
	radius: number;
	speed: number;
	lifetime: number;
	spread: number;
	position: 'linear' | 'sin' | 'radial';
	origin: 'entity' | 'target' | 'start';
	time: 'linear' | 'boomerang' | 'inverse';
	trueDamage: boolean;
	textures: string[];
	onHit: Obj[];
	delay: number;
};

export function attack(raw: Obj | undefined): Attack | undefined {
	if (!raw) return undefined;
	const type = enumOf(raw, 'type', ['slash', 'projectile', 'bomb', 'aoe', 'laser'] as const, 'slash');
	const damage = num(raw, 'damage');
	const time = enumOf(raw, 'time', ['linear', 'boomerang', 'inverse'] as const, 'linear');
	const tooltipCount = field(raw, 'tooltipCount');
	return {
		raw,
		type,
		minDamage: num(raw, 'minDamage', damage),
		maxDamage: num(raw, 'maxDamage', damage),
		armorDamage: num(raw, 'armorDamage'),
		hitCount: num(raw, 'hitCount', time === 'boomerang' ? 2 : 1),
		count: num(raw, 'count', 1),
		tooltipCount: tooltipCount === undefined ? undefined : Number(tooltipCount),
		radius: num(raw, 'radius'),
		speed: num(raw, 'speed'),
		lifetime: num(raw, 'lifetime'),
		spread: num(raw, 'spread') % 360,
		position: enumOf(raw, 'position', ['linear', 'sin', 'radial'] as const, 'linear'),
		origin: enumOf(raw, 'origin', ['entity', 'target', 'start'] as const, type === 'aoe' || type === 'bomb' ? 'target' : 'entity'),
		time,
		trueDamage: bool(raw, 'trueDamage'),
		textures: list(raw, 'textures').filter((t) => typeof t === 'string'),
		onHit: actions(raw, 'onHit'),
		delay: num(raw, 'delay'),
	};
}

/** AttackDescriptorExtensions.CalculateRadialRange */
export function radialRange(a: Attack, action: Obj) {
	const max = maxRange(action);
	if (max === 0) return 0;
	const radians = (Math.abs(a.speed) * a.lifetime) / 1000 / max;
	return max * Math.sin(Math.min(radians, Math.PI) / 2);
}

export function attackRange(a: Attack, action: Obj) {
	return a.position === 'radial'
		? radialRange(a, action)
		: a.speed * (a.lifetime / 1000) * (a.time === 'boomerang' ? 0.5 : 1);
}

// the game's model Functions, in float32
const f = Math.fround;

/** Stat.AttackCooldown, in ms. */
export function attackCooldown(dexterity: number, rateOfFire: number) {
	const dexMul = f(f(0.2) + f(dexterity * f(0.0175)));
	const aps = f(f(rateOfFire) * dexMul);
	return Math.trunc(f(1000 / aps));
}

export const timeStep = 50;
export const scaleTime = (t: number, s: number) => Math.floor((Math.ceil(t * s) + 49) / 50) * 50;

/** Stat.Damage, without status effects. */
export const damageAt = (damage: number, strength: number) => Math.trunc(damage * f(0.25 + strength * 0.015));

/** Level 1 to 20 (CharacterDefinition). */
export const statAtLevel = (base: number, max: number, level: number) => base + Math.trunc(((max - base) * (level - 1)) / 19);
