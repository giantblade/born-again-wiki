// Link-preview images (Open Graph): the site's card, and a square sprite thumbnail per item, enemy and class page
import sharp from 'sharp';
import path from 'node:path';
import { textureOf, type Def } from './game';

const pub = (file: string) => path.join(process.cwd(), 'public', file);
const background = '#1b1a20';

/** The site's card, 1200×630: the hero art, the cover-template fade, the logo. */
export async function siteCard(): Promise<Buffer> {
	const [w, h] = [1200, 630];
	const art = await sharp(pub('hero-art.png')).resize(w, h, { fit: 'cover', position: 'north', kernel: 'nearest' }).toBuffer();
	const fade = await sharp(pub('hero-fade.png')).resize(w, h, { fit: 'fill' }).toBuffer();
	const logoWidth = 760;
	const logo = await sharp(pub('hero-logo.png')).resize({ width: logoWidth, kernel: 'nearest' }).toBuffer();
	const { height: logoHeight = 0 } = await sharp(logo).metadata();
	return sharp({ create: { width: w, height: h, channels: 4, background } })
		.composite([
			{ input: art },
			{ input: fade },
			{ input: logo, left: Math.round((w - logoWidth) / 2), top: h - logoHeight - 70 },
		])
		.png()
		.toBuffer();
}

/** A definition's sprite, scaled up by whole pixels onto a 600×600 square; undefined without a sprite. */
export async function spriteCard(def: Def): Promise<Buffer | undefined> {
	const texture = textureOf(def);
	if (!texture) return undefined;
	const size = 600;
	const sprite = sharp(pub(`sprites/${texture}.png`));
	const { width = 1, height = 1 } = await sprite.metadata();
	const scale = Math.max(1, Math.floor((size * 0.7) / Math.max(width, height)));
	const big = await sprite.resize(width * scale, height * scale, { kernel: 'nearest' }).toBuffer();
	return sharp({ create: { width: size, height: size, channels: 4, background } })
		.composite([{ input: big, gravity: 'center' }])
		.png()
		.toBuffer();
}

/** The head tags a page's preview image needs: the image, its size, and the card it makes. */
export function ogImageHead(site: URL | undefined, file: string, alt: string, square: boolean) {
	const url = new URL(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/${file}`, site ?? 'https://wiki.bornagain.gg').href;
	const [w, h] = square ? [600, 600] : [1200, 630];
	return [
		{ tag: 'meta' as const, attrs: { property: 'og:image', content: url } },
		{ tag: 'meta' as const, attrs: { property: 'og:image:width', content: String(w) } },
		{ tag: 'meta' as const, attrs: { property: 'og:image:height', content: String(h) } },
		{ tag: 'meta' as const, attrs: { property: 'og:image:alt', content: alt } },
		{ tag: 'meta' as const, attrs: { name: 'twitter:image', content: url } },
		{ tag: 'meta' as const, attrs: { name: 'twitter:card', content: square ? 'summary' : 'summary_large_image' } },
	];
}
