import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';
import { docsLoader } from '@astrojs/starlight/loaders';
import { docsSchema } from '@astrojs/starlight/schema';

export const collections = {
	docs: defineCollection({ loader: docsLoader(), schema: docsSchema() }),
	// src/content/notes/<section>/<slug>.md
	notes: defineCollection({
		loader: glob({ pattern: '**/*.md', base: './src/content/notes' }),
		schema: z.object({ title: z.string().optional() }),
	}),
};
