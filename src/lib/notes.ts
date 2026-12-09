// Player notes: src/content/notes/<section>/<slug>.md.
import { getCollection, type CollectionEntry } from 'astro:content';

export const repo = 'https://github.com/Unnamed-Studios-LLC/Born-Again-Wiki';
const all = await getCollection('notes');
const byId = new Map(all.map((n) => [n.id, n]));

export function noteFor(section: string, slug: string): CollectionEntry<'notes'> | undefined {
	return byId.get(`${section}/${slug}`);
}

export function noteEditUrl(section: string, slug: string) {
	const path = `src/content/notes/${section}/${slug}.md`;
	return byId.has(`${section}/${slug}`)
		? `${repo}/edit/main/${path}`
		: `${repo}/new/main?filename=${encodeURIComponent(path)}&value=${encodeURIComponent('---\ntitle: Notes\n---\n\n')}`;
}
