// Tooltip HTML: port of the game client ItemTooltip, ActionTooltip and ModifierTooltip (Hud/Tooltips/Content).

import { classes, definitions, get, isHidden, pixel, strings, sprites, textureOf, uiSprites, type Def } from './game';
import {
	abilityStyles, actionClass, actions, archetypeOf, attack, attackCooldown, attackRange, beneficialEffects, bool, enumOf,
	field, flatten, list, maxRange, minRange, num, rarityNumber, rarityValues, scaleTime, statIcons, statTypes, statKeys,
	statusEffects, timeStep, triggerEvents, type Attack, type Obj, type Rarity,
} from './model';

const base = (import.meta.env?.BASE_URL ?? '/').replace(/\/$/, '');

// Color.asset
export const colors = {
	scrollSub: '#604D3E',
	soul: '#007D90',
	armorDamage: '#4646E5',
	red: '#CA2B2B',
	green: '#179F2F',
	black: '#000000',
	white: '#FFFFFF',
};
export const styleColors: Record<string, string> = {
	power: '#E21044', finesse: '#FFFA42', agility: '#00499C', focus: '#D4480B', support: '#21A61B', defense: '#4D4D4D',
};
/** Common and Uncommon use the scroll's ink. */
export const rarityColors: Record<string, string> = {
	common: colors.scrollSub, uncommon: colors.scrollSub, limited: '#A66F1A', admin: '#1A1A1A', rare: '#AD0040',
	epic: '#22822C', ancestral: '#D13737', mythic: '#0008AD', exalted: '#5800C0',
};
export const styleColor = (style: string) => styleColors[style] ?? styleColors.power;

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** TextMeshPro tags (size, color, sprite) to escaped HTML. */
export function rich(s: string): string {
	return escape(s)
		.replace(/&lt;size=(\d+)%&gt;/gi, (_, p) => `<span style="font-size:${Number(p)}%">`)
		.replace(/&lt;\/size&gt;/gi, '</span>')
		.replace(/&lt;color=(#[0-9a-f]{3,8})&gt;/gi, (_, c) => `<span style="color:${c}">`)
		.replace(/&lt;\/color&gt;/gi, '</span>')
		.replace(/&lt;sprite name=&quot;([a-z0-9-]+)&quot;&gt;/gi, (_, n) => uiImg(n, 1, true));
}

const t = (key: string, fallback?: string) => strings[key] ?? fallback ?? key;
const enumString = (prefix: string, value: string) => strings[`${prefix}.${value.toLowerCase()}`] ?? value;
/** "{0:0.##}" */
export const dec = (n: number) => String(Math.round(n * 100) / 100);
const grouped = (n: number) => n.toLocaleString('en-US');
const fill = (format: string, values: Record<string, string | number>) =>
	Object.entries(values).reduce((s, [k, v]) => s.split(`{${k}}`).join(String(v)), format);
const big = (s: string | number, color = colors.black) => `<size=125%><color=${color}>${s}</color></size>`;

function uiImg(name: string, scale = 1, inline = false, extraStyle = '') {
	const info = uiSprites[name];
	if (!info) return '';
	const style = `width:calc(${info.w * scale} * var(--px));height:calc(${info.h * scale} * var(--px));${inline ? 'vertical-align:middle;' : ''}${extraStyle}`;
	return `<img src="${base}/ui/${name}.png" alt="" style="${style}">`;
}
function spriteImg(name: string | undefined, scale = 1, extraStyle = '') {
	if (!name || !sprites[name]) return '';
	const info = sprites[name];
	return `<img src="${base}/sprites/${name}.png" alt="" style="width:calc(${info.w * scale} * var(--px));height:calc(${info.h * scale} * var(--px));${extraStyle}">`;
}
const statusIcon = (effect: string) => uiImg(`world-ui-status-${effect.toLowerCase()}`);
const span = (cls: string, html: string) => `<span class="${cls}">${html}</span>`;

type Align = 'center' | 'left';
class Out {
	html: string[] = [];
	row(cells: string[], cls = '') {
		const content = cells.filter(Boolean);
		if (content.length) this.html.push(`<div class="tt-row ${cls}">${content.join('')}</div>`);
	}
	line(html: string, align: Align = 'center', cls = 's6 sub') {
		this.row([span(cls, html)], align === 'left' ? 'left' : '');
	}
	sep() {
		this.html.push(`<div class="tt-sep" style="--sep:url('${base}/ui/world-ui-separator.png')"></div>`);
	}
	raw(html: string) {
		this.html.push(html);
	}
	toString() {
		return this.html.join('');
	}
}

// ActionTooltip
type ActionContext = { def: Def; showRange: boolean; centered: boolean; scalar: number; onHit: boolean; timeScalar: number };

function gameActions(out: Out, list: Obj[], ctx: ActionContext) {
	for (const a of list) gameAction(out, a, ctx);
}

function gameAction(out: Out, a: Obj, ctx: ActionContext) {
	const cls = actionClass(a);
	const align: Align = ctx.centered ? 'center' : 'left';
	if (!bool(a, 'tooltip', true)) {
		if (cls === 'delayed') gameActions(out, actions(a), ctx);
		return;
	}
	const seconds = (ms: number) => `${dec(ms / 1000)}s`;
	switch (cls) {
		case 'attack': {
			const descriptor = attack(list(ctx.def, 'attacks')[num(a, 'index')]);
			if (descriptor) attackLines(out, a, descriptor, ctx);
			break;
		}
		case 'crystal': {
			const style = enumOf(a, 'style', abilityStyles, 'none');
			out.line(fill(rich(t('tooltip.crystalpath')), {
				count: num(a, 'count', 1),
				style: `<span style="color:${styleColor(style)}">${escape(enumString('abilitystyle', style))}</span>`,
			}), 'center', 's6');
			break;
		}
		case 'damageovertime': {
			const effect = enumOf(a, 'statusEffect', statusEffects, 'none');
			const total = num(a, 'damage') * num(a, 'ticks');
			const text = fill(t('tooltip.damageovertime'), {
				damage: big(total, bool(a, 'trueDamage') ? colors.white : colors.red),
				seconds: seconds(num(a, 'ticks') * num(a, 'tickRate')),
			});
			out.row([effect !== 'none' ? statusIcon(effect) : '', span('s6 sub', rich(text))], ctx.centered ? '' : 'left');
			break;
		}
		case 'delayed': {
			out.line(rich(fill(t('tooltip.delayed'), { seconds: seconds(num(a, 'duration')) })), align, 's6');
			gameActions(out, actions(a), ctx);
			break;
		}
		case 'experience':
			out.row([uiImg('world-ui-experience'), span('s6 sub', rich(fill(t('tooltip.experience'), {
				amount: grouped(Math.trunc(num(a, 'amount') * ctx.scalar)),
			})))], ctx.centered ? '' : 'left');
			break;
		case 'boost': {
			const boost = get(field(a, 'item'));
			if (!boost) break;
			out.line(rich(fill(t('tooltip.boost'), { boost: boost.name, minutes: grouped(num(a, 'minutes')) })), align);
			break;
		}
		case 'portal': {
			const world = String(field(a, 'worldType') ?? '').toLowerCase();
			const portal = classPortal(world);
			if (portal) out.line(rich(fill(t('tooltip.portal'), { portal: portal.name })), align);
			break;
		}
		case 'force': {
			const range = dec((num(a, 'magnitude', 20) * ctx.scalar) / 10);
			out.line(rich(fill(t(ctx.onHit ? 'tooltip.knockup' : 'tooltip.jump'), { range })), align);
			break;
		}
		case 'heal': {
			const amount = num(a, 'amount');
			const percent = num(a, 'percent');
			if (amount > 0)
				out.row([uiImg(statIcons.maxhealth), span('s6 sub', rich(fill(t('tooltip.heal'), { amount: dec(amount * ctx.scalar) })))], ctx.centered ? '' : 'left');
			if (percent > 0)
				out.row([uiImg(statIcons.maxhealth), span('s6 sub', rich(fill(t('tooltip.heal'), { amount: `${dec(percent * ctx.scalar)}%` })))], ctx.centered ? '' : 'left');
			break;
		}
		case 'healtarget':
			out.row([uiImg(statIcons.maxhealth), span('s6 sub', rich(fill(t('tooltip.healtargethealth'), {
				percent: String(Math.round(num(a, 'percent') / 10 * 10) / 10),
			})))], ctx.centered ? '' : 'left');
			break;
		case 'knockback': {
			const magnitude = num(a, 'magnitude', 1);
			const normalized = bool(a, 'normalized', true);
			const key = magnitude >= 0
				? normalized ? 'tooltip.knockback.normal' : 'tooltip.knockback'
				: normalized ? 'tooltip.pull.normal' : 'tooltip.pull';
			out.line(rich(fill(t(key), { range: dec(Math.abs(magnitude)) })), 'left');
			break;
		}
		case 'move': {
			const min = minRange(a), max = maxRange(a);
			const key = max === 0 ? 'tooltip.stationary' : min === 0 ? 'tooltip.moveupto' : min !== max ? 'tooltip.movebetween' : 'tooltip.move';
			out.line(rich(fill(t(key), {
				seconds: seconds(scaleTime(num(a, 'duration'), ctx.timeScalar)),
				minrange: min,
				maxrange: max,
			})), align);
			break;
		}
		case 'quest': {
			const quest = get(field(a, 'type'));
			if (!quest) break;
			out.line(escape(t('tooltip.rewards')), 'center', 's6');
			for (const phase of list(quest, 'phases')) for (const reward of list(phase, 'rewards')) out.line(escape(rewardText(reward)), 'center');
			break;
		}
		case 'reducecooldowns':
			out.line(rich(fill(t('tooltip.reducecooldowns'), { seconds: seconds(num(a, 'duration', 50)) })), align);
			break;
		case 'refreshattack':
			out.line(rich(t('tooltip.refreshbasicattack')), align);
			break;
		case 'shield':
			out.line(rich(fill(t('tooltip.gainshield'), { amount: num(a, 'amount') })), align);
			break;
		case 'statuseffect':
			statusEffectLine(out, enumOf(a, 'type', statusEffects, 'none'), Math.floor(num(a, 'duration') * ctx.scalar), ctx.centered, ctx.onHit);
			break;
	}
}

function statusEffectLine(out: Out, effect: string, duration: number, centered: boolean, onHit: boolean) {
	if (effect === 'none') return;
	const name = enumString('statuseffects', effect);
	let text: string;
	if (duration === timeStep) text = escape(name);
	else {
		const key = onHit && beneficialEffects.has(effect) ? 'tooltip.statuseffectparty' : 'tooltip.statuseffect';
		text = rich(fill(t(key), { status: name, seconds: `${dec(duration / 1000)}s` }));
	}
	out.row([statusIcon(effect), span('s6 sub', text)], centered ? '' : 'left');
}

function attackIcon(a: Attack) {
	if (a.type === 'slash') {
		const degrees = a.spread === 0 ? 360 : a.spread;
		const pct = (degrees / 360) * 100;
		return uiImg('world-ui-slash', 1, false,
			`-webkit-mask:conic-gradient(from ${-degrees / 2}deg,#000 ${pct}%,transparent 0);mask:conic-gradient(from ${-degrees / 2}deg,#000 ${pct}%,transparent 0)`);
	}
	if (a.type === 'aoe') return uiImg('world-ui-aoe');
	if (a.type === 'bomb' && a.textures.length === 0) return uiImg('world-ui-bomb');
	if (a.textures.length > 0) return spriteImg(a.textures[0]);
	return '';
}

function attackLines(out: Out, action: Obj, a: Attack, ctx: ActionContext) {
	const count = a.tooltipCount ?? a.count;
	const countHtml = count > 1 ? span('s6', `x${count}`) : '';
	const icon = attackIcon(a);
	if ((a.type === 'aoe' || a.type === 'bomb') && a.minDamage === 0) {
		out.row([icon, span('s7', 'Party'), countHtml]);
	} else if (a.minDamage > 0) {
		let reach = '';
		if (a.position !== 'radial') {
			reach = a.type === 'bomb' || a.type === 'aoe' || a.type === 'slash'
				? `${escape(t('tooltip.radius'))}: ${rich(big(dec(a.radius)))}`
				: `${escape(t('tooltip.range'))}: ${rich(big(dec(attackRange(a, action) + a.radius)))}`;
		}
		out.row([
			icon,
			span(`s11 ${a.trueDamage ? 'white' : ''}`, String(a.minDamage)),
			countHtml,
			reach ? span('s6 sub r', reach) : '',
		], 'split');
	} else {
		out.row([icon, countHtml]);
	}
	if (a.armorDamage > 0)
		out.row([span('s6 sub', escape(t('tooltip.armorbreak'))), `<span class="s8" style="color:${colors.armorDamage}">${a.armorDamage}</span>`], 'left');
	if (a.onHit.length) gameActions(out, a.onHit, { ...ctx, centered: false, scalar: 1, onHit: true });
}

// ModifierTooltip
const signed = (n: number) => `${n > 0 ? '+' : ''}${n}%`;
const tenths = (n: number) => `+${dec(n / 10)}%`;

function modifiers(out: Out, def: Def, list: Obj[]) {
	for (const m of list) modifier(out, def, m);
}

function modifier(out: Out, def: Def, m: Obj) {
	const cls = String(field(m, 'class') ?? '').toLowerCase();
	const iconRow = (icon: string, html: string, cls = 's7') => out.row([icon, span(cls, html)]);
	switch (cls) {
		case 'abilitydamage':
			out.line(rich(fill(t('modifier.abilitydamage'), { percent: signed(num(m, 'percent')) })), 'center', 's8');
			break;
		case 'attackabsorb':
			iconRow(uiImg(statIcons.maxhealth), rich(fill(t('tooltip.attackabsorb'), { percent: tenths(num(m, 'chance')) })));
			break;
		case 'attackreflect':
			iconRow(uiImg('world-ui-attack-reflect'), rich(fill(t('tooltip.attackreflect'), { percent: tenths(num(m, 'percent')) })));
			break;
		case 'bank': {
			const access = list(m, 'access').map((x) => String(x).toLowerCase());
			const key = access.length === 0 || access.includes('none') ? 'modifier.bankingnone'
				: access.includes('take') ? 'modifier.bankingfull' : 'modifier.bankingdeposit';
			out.line(escape(t(key)), 'center', 's7 sub');
			break;
		}
		case 'blockchance':
			iconRow(uiImg('menu-ui-stat-block'), rich(fill(t('modifier.blockchance'), { percent: tenths(num(m, 'chance')) })));
			break;
		case 'charge': {
			const charges = num(m, 'charges', 1);
			out.line(rich(fill(t(charges > 1 ? 'modifier.charges' : 'modifier.charge'), {
				count: charges,
				archetype: enumString('slotarchetype', String(field(m, 'archetype') ?? 'none')),
			})), 'center', 's7');
			break;
		}
		case 'avoiddamage': case 'highhealth': case 'lowhealth': case 'statuseffect':
			condition(out, def, m, cls, true);
			break;
		case 'cooldown': {
			const percent = num(m, 'percent');
			iconRow(uiImg('menu-ui-stat-cooldown'),
				rich(fill(t('modifier.cooldown'), { percent: signed(percent), archetype: enumString('slotarchetype', String(field(m, 'archetype') ?? 'none')) })),
				`s7 ${percent > 0 ? 'red' : ''}`);
			break;
		}
		case 'criticalstrike':
			iconRow(uiImg('menu-ui-stat-crit'), rich(fill(t('modifier.criticalstrike'), { percent: tenths(num(m, 'chance')) })));
			break;
		case 'death': {
			const type = enumOf(m, 'type', ['none', 'continuable', 'threadend'] as const, 'threadend');
			if (type === 'continuable') out.line(escape(t('modifier.deathcontinuable')), 'center', 's7 green');
			if (type === 'threadend') out.line(escape(t('modifier.deaththreadend')), 'center', 's7 red');
			break;
		}
		case 'dot':
			out.line(rich(fill(t('modifier.dotdamage'), { percent: `${num(m, 'percent')}%` })), 'center', 's7');
			out.row([statusIcon('poisoned'), statusIcon('bleeding'), statusIcon('burning')]);
			break;
		case 'experience':
			out.line(`Gain ${dec(num(m, 'multiplier', 1))}x experience`, 'center', 's7');
			break;
		case 'lootchance':
			out.line(`+${num(m, 'percent')}% loot chance`, 'center', 's7');
			break;
		case 'groundforceimmunity':
			out.line(rich(fill(t('modifier.groundforceimmunity'), { percent: `${num(m, 'immunity')}%` })), 'center', 's7');
			break;
		case 'honor':
			out.line(`Gain ${dec(num(m, 'multiplier', 1))}x honor`, 'center', 's7');
			break;
		case 'honorcap':
			out.line(rich(fill(t('modifier.honorcap'), { honor: `<sprite name="honor-c">${grouped(num(m, 'amount'))}` })), 'center', 's7 sub');
			break;
		case 'immunity': {
			const effect = enumOf(m, 'type', statusEffects, 'none');
			iconRow(statusIcon(effect), rich(fill(t('modifier.immunity'), { percent: `-${num(m, 'immunity')}%`, status: enumString('statuseffects', effect) })));
			break;
		}
		case 'increasebuffs':
			out.line(rich(fill(t('modifier.increasebuffs'), { amount: `+${dec(num(m, 'duration') / 1000)}s` })), 'center', 's7');
			break;
		case 'levelcap':
			out.line(rich(fill(t('modifier.levelcap'), { level: grouped(num(m, 'level')) })), 'center', 's7 sub');
			break;
		case 'loot': {
			const rarity = enumOf(m, 'rarity', rarityValues, 'common');
			out.line(rich(fill(t('modifier.maxloot'), { rarity: `<color=${rarityColors[rarity]}>${t(`rarity.${rarity}`)}</color>` })), 'center', 's7');
			break;
		}
		case 'regencap':
			out.line(rich(fill(t('modifier.regencap'), { percent: `${num(m, 'percent', 100)}%` })), 'center', 's7 red');
			break;
		case 'stat': {
			const type = enumOf(m, 'type', statTypes, 'maxhealth');
			const percent = num(m, 'percent');
			out.row([uiImg(statIcons[type]), span('s8', percent !== 0 ? `+${percent}%` : `+${num(m, 'amount')}`)]);
			break;
		}
		case 'trade':
			if (!bool(m, 'enabled')) out.line(escape(t('modifier.tradingnone')), 'center', 's7 sub');
			break;
		case 'trigger': {
			for (const c of list(m, 'conditions')) {
				const cc = String(field(c, 'class') ?? '').toLowerCase();
				if (['avoiddamage', 'highhealth', 'lowhealth', 'statuseffect'].includes(cc)) condition(out, def, c, cc, false);
			}
			const events = list(m, 'events').map((e) => String(e).toLowerCase()).filter((e) => triggerEvents.includes(e as any) && e !== 'none');
			const name = (e: string) => (statusEffects.includes(e as any) ? enumString('statuseffects', e) : enumString('triggerevent', e));
			const text = events
				.map((e, i) => fill(t(i === 0 ? 'modifier.trigger' : 'modifier.trigger.append'), { trigger: `<size=130%>${name(e)}</size>` }))
				.join(' ');
			out.line(rich(text), 'center', 's6');
			gameActions(out, actions(m), { def, showRange: false, centered: true, scalar: 1, onHit: false, timeScalar: 1 });
			const cooldown = num(m, 'cooldown');
			if (cooldown > 50) out.line(rich(fill(t('modifier.trigger.cooldown'), { seconds: dec(cooldown / 1000) })), 'center', 's5 sub');
			break;
		}
		case 'truedamage':
			iconRow(uiImg('menu-ui-stat-true'), rich(fill(t('modifier.truedamage'), { percent: tenths(num(m, 'chance')) })));
			break;
	}
}

function condition(out: Out, def: Def, m: Obj, cls: string, withActions: boolean) {
	switch (cls) {
		case 'avoiddamage':
			out.line(rich(fill(t('modifier.avoiddamage'), { seconds: `${dec(num(m, 'duration', 100) / 1000)}s` })), 'center', 's8');
			break;
		case 'highhealth':
			out.line(rich(fill(t('modifier.highhealth'), { percent: `${num(m, 'percentage')}%` })), 'center', 's8');
			break;
		case 'lowhealth':
			out.line(rich(fill(t('modifier.lowhealth'), { percent: `${num(m, 'percentage')}%` })), 'center', 's8');
			break;
		case 'statuseffect': {
			const effects = list(m, 'types').map((e) => String(e).toLowerCase()).filter((e) => statusEffects.includes(e as any));
			const text = effects
				.map((e, i) => fill(t(i === 0 ? 'modifier.statuseffect' : 'modifier.trigger.append'), {
					effect: enumString('statuseffects', e),
					trigger: `<size=130%>${enumString('statuseffects', e)}</size>`,
				}))
				.join(' ');
			out.line(rich(text), 'center', 's6');
			break;
		}
	}
	if (!withActions) return;
	gameActions(out, actions(m), { def, showRange: false, centered: true, scalar: 1, onHit: false, timeScalar: 1 });
	const cooldown = num(m, 'cooldown');
	if (cooldown > 50) out.line(rich(fill(t('modifier.every'), { seconds: dec(cooldown / 1000) })), 'center', 's5 sub');
}

// ItemTooltip
function statIncreases(out: Out, stats: Obj | undefined) {
	const cells = statTypes
		.map((s) => [s, num(stats, statKeys[s])] as const)
		.filter(([, v]) => v !== 0)
		.map(([s, v]) => `<span class="tt-stat">${uiImg(statIcons[s])}<span${v < 0 ? ' class="red"' : ''}>${v > 0 ? '+' : ''}${v}</span></span>`);
	if (cells.length) out.raw(`<div class="tt-stats" style="grid-template-columns:repeat(${Math.min(3, cells.length)},auto)">${cells.join('')}</div>`);
}

/** Base dexterity of the first class that can use the slot. */
function dexterityFor(slot: string) {
	const c = classes.find((x) => list(x, 'slotTypes').some((s) => String(s).toLowerCase() === slot));
	return num(field(c, 'stats'), 'dexterity');
}

function basicAttack(out: Out, def: Def, slot: string) {
	const attacks = list(def, 'attacks');
	const cycle = list(def, 'basicCycle');
	const cycleActions = flatten(cycle.flatMap((c) => actions(c)));
	let minDamage = Infinity, maxDamage = -Infinity, minArmor = Infinity, maxArmor = -Infinity, maxRangeSeen = 0;
	const shown = cycleActions.filter((a) => actionClass(a) === 'attack' && bool(a, 'tooltip', true));
	for (const action of shown) {
		const a = attack(attacks[num(action, 'index')]);
		if (!a) continue;
		if (a.maxDamage > 0) { minDamage = Math.min(minDamage, a.minDamage); maxDamage = Math.max(maxDamage, a.maxDamage); }
		if (a.armorDamage > 0) { minArmor = Math.min(minArmor, a.armorDamage); maxArmor = Math.max(maxArmor, a.armorDamage); }
		let range = attackRange(a, action);
		if (a.origin === 'target') range += maxRange(action);
		maxRangeSeen = Math.max(maxRangeSeen, range + a.radius);
	}
	let minCount = Infinity, maxCount = -Infinity;
	for (const c of cycle) {
		let count = 0;
		for (const action of flatten(actions(c))) {
			if (actionClass(action) !== 'attack' || !bool(action, 'tooltip', true)) continue;
			const a = attack(attacks[num(action, 'index')]);
			if (a) count += a.count * a.hitCount;
		}
		if (count === 0) continue;
		minCount = Math.min(minCount, count);
		maxCount = Math.max(maxCount, count);
	}
	const range = `${escape(t('tooltip.range'))}: ${rich(big(dec(maxRangeSeen)))}`;
	if (maxDamage > 0) {
		const damage = minDamage === maxDamage ? `${minDamage}` : `${minDamage}-${maxDamage}`;
		const count = minCount !== maxCount || minCount > 1 ? `x${minCount}${minCount !== maxCount ? `-${maxCount}` : ''}` : '';
		out.row([
			span('s6 sub', `${escape(t('tooltip.damage'))}:`),
			span('s10', damage),
			count ? span('s6', count) : '',
			span('s6 sub r', range),
		], 'split');
	} else {
		out.row([span('s6 sub r', range)], 'split');
	}
	if (maxArmor > 0)
		out.row([span('s6 sub', escape(t('tooltip.armorbreak'))),
			`<span class="s8" style="color:${colors.armorDamage}">${minArmor === maxArmor ? minArmor : `${minArmor}-${maxArmor}`}</span>`], 'left');

	const timeScalar = attackCooldown(dexterityFor(slot), num(def, 'rateOfFire', 1)) / 1000;
	const ctx: ActionContext = { def, showRange: false, centered: false, scalar: 1, onHit: true, timeScalar };
	const onHits = flatten(shown.flatMap((action) => attack(attacks[num(action, 'index')])?.onHit ?? []));
	gameActions(out, onHits, ctx);
	const seen = new Set<string>();
	const unique = cycleActions.filter((a) => {
		const c = actionClass(a);
		if (!bool(a, 'tooltip', true) || c === 'attack' || seen.has(c)) return false;
		seen.add(c);
		return true;
	});
	gameActions(out, unique, { ...ctx, onHit: false });
}

/** The game builds an ability or consumable only from a non-empty object. */
const enabled = (o: unknown) => !!o && typeof o === 'object' && Object.keys(o as object).length > 0;

export function rarityOf(def: Def): Rarity {
	return enumOf(def, 'rarity', rarityValues, 'common');
}

export type TooltipModel = { html: string; rarity: Rarity; scroll: string };

/** Items, blessings, hats, pets and boosts. */
export function itemTooltip(def: Def): TooltipModel {
	const out = new Out();
	const rarity = rarityOf(def);
	const isBlessing = def.class === 'blessing';
	const texture = textureOf(def);

	// a thread: its icon on its own, no slot plate
	if (isBlessing && String(def.blessingStyle ?? '').toLowerCase() === 'birth') {
		out.raw(`<div class="tt-icon">${spriteImg(texture)}</div>`);
		out.raw(`<div class="tt-title">${escape(def.name)}</div>`);
		if (def.description) out.raw(`<div class="tt-desc">${escape(def.description)}</div>`);
		out.sep();
		modifiers(out, def, list(def, 'modifiers'));
		return { html: out.toString(), rarity, scroll: scrollFor('none') };
	}

	out.raw(`<div class="tt-slot"><div class="tt-slot-frame" style="background-image:url('${base}/ui/world-ui-tooltip-slot.png')">${spriteImg(texture)}</div></div>`);
	out.raw(`<div class="tt-title">${escape(def.name)}</div>`);
	let description = def.description ?? '';
	if (!description && def.class === 'hat') description = t('desc.defaulthat', 'A wearable cosmetic to spice up the look of your ronin!');
	if (!description && def.class === 'pet') description = t('desc.defaultpet', 'A tiny companion that will follow you around.');
	if (description) out.raw(`<div class="tt-desc">${escape(description)}</div>`);

	if (def.class === 'boost') return { html: out.toString(), rarity, scroll: scrollFor(rarity) };

	statIncreases(out, field(def, 'stats'));
	const slot = String(field(def, 'slotType') ?? 'general').toLowerCase();
	const isItem = def.class === 'item' || def.class === 'backpack' || isBlessing;

	if (isItem) {
		if (list(def, 'basicCycle').length && archetypeOf(slot) === 'weapon') basicAttack(out, def, slot);

		const rateOfFire = num(def, 'rateOfFire', 1);
		if (rateOfFire !== 1)
			out.row([span('s6 sub', `${escape(t('tooltip.rateoffire'))}:`), span('s8', `${Math.round(rateOfFire * 100)}%`)], 'left');

		const ctx: ActionContext = { def, showRange: false, centered: false, scalar: 1, onHit: false, timeScalar: 1 };
		const consumable = field(def, 'consumable');
		if (enabled(consumable)) {
			out.sep();
			gameActions(out, actions(consumable), { ...ctx, centered: true });
		}

		const ability = field(def, 'ability');
		if (enabled(ability)) {
			out.sep();
			out.row([
				span('s6', escape(String(field(ability, 'name') ?? '(unset)'))),
				span('s6 sub r', `${escape(t('tooltip.cooldown'))}: ${rich(big(`${dec(num(ability, 'cooldown', 100) / 1000)}s`, colors.soul))}`),
			], 'split');
			const charges = num(ability, 'charges', 1);
			if (charges > 1) out.line(escape(fill(t('tooltip.abilitycharges'), { 0: charges })), 'left');
			gameActions(out, actions(ability), ctx);
			if (isBlessing) modifiers(out, def, list(def, 'modifiers'));
		}

		if (isBlessing) {
			out.sep();
			const style = enumOf(def, 'abilityStyle', abilityStyles, 'none');
			if (style !== 'none') out.raw(`<div class="tt-row"><span class="s8" style="color:${styleColor(style)}">${escape(enumString('abilitystyle', style))}</span></div>`);
			modifiers(out, def, list(def, 'modifiers'));
		} else if (list(def, 'modifiers').length) {
			out.sep();
			modifiers(out, def, list(def, 'modifiers'));
		}
	} else if (list(def, 'modifiers').length) {
		out.sep();
		modifiers(out, def, list(def, 'modifiers'));
	}

	const notes: string[] = [];
	if ((def.class === 'hat' || def.class === 'pet') && rarity !== 'admin') {
		const limitedUp = rarityNumber[rarity] >= rarityNumber.limited;
		const cost = num(def, 'saveCost', def.class === 'hat' ? (limitedUp ? 750 : 250) : limitedUp ? 1500 : 500);
		notes.push(span('s6', rich(fill(t(def.class === 'hat' ? 'tooltip.wardrobepermanent' : 'tooltip.sanctuarypermanent'), { cost: grouped(cost) }))));
	}
	if (!bool(def, 'tradable', true)) notes.push(span('s6 red', escape(t('tooltip.nottradable'))));
	if (notes.length) out.raw(`<div class="tt-note">${notes.join('<br>')}</div>`);

	if (isItem && !isBlessing) {
		out.raw(`<div class="tt-footer"><span class="sub">${escape(enumString('slottype', slot))}</span><span style="color:${rarityColors[rarity]}">${escape(t(`rarity.${rarity}`))}</span></div>`);
	} else if (def.class !== 'blessing') {
		out.raw(`<div class="tt-footer"><span class="sub">${def.class === 'hat' ? 'Hat' : def.class === 'pet' ? 'Pet' : ''}</span><span style="color:${rarityColors[rarity]}">${field(def, 'rarity') ? escape(t(`rarity.${rarity}`)) : ''}</span></div>`);
	}
	return { html: out.toString(), rarity, scroll: scrollFor(isItem && !isBlessing ? rarity : 'none') };
}

/** 9-sliced scroll sprite at a pixel scale. */
export function scrollStyle(scroll: string) {
	const border = uiSprites[scroll]?.border ?? [6, 6, 6, 6];
	return [
		`--px:${pixel}px`,
		`border-image-source:url('${base}/ui/${scroll}.png')`,
		`border-image-slice:${border.join(' ')} fill`,
		`border-width:${border.map((b) => `calc(${b} * var(--px))`).join(' ')}`,
	].join(';');
}

export function scrollFor(rarity: string) {
	const name = `world-ui-scroll-${rarity}`;
	return uiSprites[name] && !['common', 'uncommon'].includes(rarity) ? name : 'world-ui-scroll';
}

export function attackTooltip(def: Def, index: number, action: Obj = { class: 'attack', index }): string {
	const out = new Out();
	const a = attack(list(def, 'attacks')[index]);
	if (a) attackLines(out, action, a, { def, showRange: true, centered: false, scalar: 1, onHit: false, timeScalar: 1 });
	return out.toString();
}

export function modifiersTooltip(def: Def, list: Obj[]): string {
	const out = new Out();
	modifiers(out, def, list);
	return out.toString();
}

function classPortal(world: string): Def | undefined {
	return definitions.find((d) => d.class === 'portal' && !isHidden(d) && String(field(d, 'worldType') ?? '').toLowerCase() === world);
}

function rewardText(reward: Obj): string {
	const cls = String(field(reward, 'class') ?? '').toLowerCase();
	const item = field(reward, 'item');
	const d = get(field(item, 'type') ?? item);
	if (d) return `${d.name}${num(item, 'count', 1) > 1 ? ` x${num(item, 'count', 1)}` : ''}`;
	return cls;
}

