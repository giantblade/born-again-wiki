// Syncs live content from the CDN into src/data and public/sprites.
// usage: npm run sync [-- --cdn https://api.bornagain.gg/cdn] [-- --version 20261208-052040] [-- --force]

import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, 'src', 'data');
const spriteDir = path.join(root, 'public', 'sprites');

const arg = (name: string) => {
	const i = process.argv.indexOf(`--${name}`);
	return i >= 0 ? process.argv[i + 1] : undefined;
};
const cdn = (arg('cdn') ?? process.env.BORN_AGAIN_CDN ?? 'https://api.bornagain.gg/cdn').replace(/\/$/, '');
const force = process.argv.includes('--force');

const wikiClasses = new Set([
	'item', 'enemy', 'character', 'blessing', 'hat', 'pet', 'boost', 'npc', 'quest', 'backpack', 'portal', 'season',
]);

type Frame = { x: number; y: number; width: number; height: number; pivotX: number; pivotY: number; duration: number };
type Loop = { name: string; frames: Frame[] };
type Animation = { name: string; loops: Loop[] };

// game checks Flags.HasNone(Hide), Hide = HideWorld|HideMinimap
const hiddenFlags = new Set(['hide', 'hideworld', 'hideminimap']);
const hiddenRarities = new Set(['admin', 'unreleased']);
function isHidden(d: any) {
	const flags = [d.flags ?? d.flag ?? []].flat().map((f: unknown) => String(f).toLowerCase());
	// "unreleased": true: not out yet (prod's content deploy strips it; dev keeps it)
	return d.unreleased === true || flags.some((f) => hiddenFlags.has(f)) || hiddenRarities.has(String(d.rarity ?? '').toLowerCase());
}

async function get(url: string) {
	const response = await fetch(url);
	if (!response.ok) throw new Error(`${url}: ${response.status} ${response.statusText}`);
	return response;
}

async function main() {
	const version = arg('version') ?? (await (await get(`${cdn}/latest.txt`)).text()).trim();
	const versionFile = path.join(dataDir, 'version.json');
	if (!force && existsSync(versionFile)) {
		const current = JSON.parse(await readFile(versionFile, 'utf8'));
		if (current.version === version) {
			console.log(`Already at content version ${version}.`);
			return;
		}
	}
	console.log(`Syncing content version ${version} from ${cdn}`);
	const base = `${cdn}/${version}`;

	const [manifest, packed, anims, atlasBytes, strings] = await Promise.all([
		get(`${base}/manifest.json`).then((r) => r.json()),
		// a definition file left empty (prod strips unreleased definitions) packs as an empty entry, `},,{`, which the
		// game's parser skips and JSON.parse rejects
		get(`${base}/packed.json`)
			.then((r) => r.text())
			.then((text) => JSON.parse(text.replace(/\}(\s*,)+\s*\{/g, '},{').replace(/^\s*\[(\s*,)+/, '[').replace(/(,\s*)+\]\s*$/, ']')) as any[]),
		get(`${base}/packed.anim`).then((r) => r.json() as Promise<Animation[]>),
		get(`${base}/packed.png`).then(async (r) => Buffer.from(await r.arrayBuffer())),
		get(`${base}/en.strings.json`).then((r) => r.json()),
	]);

	const definitions = packed
		.filter((x) => wikiClasses.has(x.class) && !isHidden(x))
		.map(({ sfx, sfxDeath, ...rest }) => rest)
		.sort((a, b) => parseInt(a.type, 16) - parseInt(b.type, 16));

	const english: Record<string, string> = {};
	for (const file of Array.isArray(strings) ? strings : [strings]) Object.assign(english, file.strings ?? {});
	const sortedStrings = Object.fromEntries(Object.entries(english).sort(([a], [b]) => a.localeCompare(b)));

	const wanted = new Set<string>();
	const collect = (value: unknown, key = '') => {
		if (typeof value === 'string') {
			if (key === 'texture' || key === 'textures' || key === 'icon') wanted.add(value);
		} else if (Array.isArray(value)) value.forEach((v) => collect(v, key));
		else if (value && typeof value === 'object')
			for (const [k, v] of Object.entries(value)) collect(v, k === 'textures' || k === 'texture' || k === 'icon' ? k : '');
	};
	definitions.forEach((d) => collect(d));

	const atlas = PNG.sync.read(atlasBytes);
	await rm(spriteDir, { recursive: true, force: true });
	await mkdir(spriteDir, { recursive: true });
	const spriteIndex: Record<string, { w: number; h: number; frames: number }> = {};
	for (const anim of anims) {
		// paths-*: the crystal path pieces (slots, lines, node frames) class pages draw the paths with
		if (!wanted.has(anim.name) && !anim.name.startsWith('paths-')) continue;
		// DefinitionExtensions.GetDisplayLoop
		const loop = ['slot', 'still', 'attack-0'].map((n) => anim.loops.find((l) => l.name === n)).find(Boolean) ?? anim.loops[0];
		const frame = loop?.frames[0];
		if (!frame || frame.width <= 0 || frame.height <= 0) continue;
		const png = new PNG({ width: frame.width, height: frame.height });
		// frame y is counted from the atlas bottom
		PNG.bitblt(atlas, png, frame.x, atlas.height - frame.y - frame.height, frame.width, frame.height, 0, 0);
		await writeFile(path.join(spriteDir, `${anim.name}.png`), PNG.sync.write(png));
		spriteIndex[anim.name] = { w: frame.width, h: frame.height, frames: loop.frames.length };
	}

	await mkdir(dataDir, { recursive: true });
	await writeFile(path.join(dataDir, 'definitions.json'), JSON.stringify(definitions, null, '\t') + '\n');
	await writeFile(path.join(dataDir, 'strings.json'), JSON.stringify(sortedStrings, null, '\t') + '\n');
	await writeFile(
		path.join(dataDir, 'sprites.json'),
		JSON.stringify(Object.fromEntries(Object.entries(spriteIndex).sort(([a], [b]) => a.localeCompare(b))), null, '\t') + '\n',
	);
	await writeFile(versionFile, JSON.stringify({ version, createdAt: manifest.createdAt }, null, '\t') + '\n');

	const missing = [...wanted].filter((n) => !spriteIndex[n]);
	console.log(
		`Wrote ${definitions.length} definitions, ${Object.keys(sortedStrings).length} strings, ` +
			`${Object.keys(spriteIndex).length} sprites` + (missing.length ? ` (${missing.length} textures not in the atlas)` : ''),
	);
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
