import type { APIRoute, GetStaticPaths } from 'astro';
import { classes, enemies, items, slugOf, textureOf, type Def } from '../../../lib/game';
import { spriteCard } from '../../../lib/og';

// one per item, enemy and class page that has a sprite (the pages link it in og:image)
export const getStaticPaths: GetStaticPaths = () =>
	(
		[
			['items', items],
			['enemies', enemies],
			['classes', classes],
		] as const
	).flatMap(([kind, defs]) => defs.filter((def) => textureOf(def)).map((def) => ({ params: { kind, slug: slugOf(def) }, props: { def } })));

export const GET: APIRoute = async ({ props }) => {
	const png = await spriteCard((props as { def: Def }).def);
	return new Response(png ? new Uint8Array(png) : null, { status: png ? 200 : 404, headers: { 'Content-Type': 'image/png' } });
};
