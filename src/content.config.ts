import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const REVIEW_TIER = z.enum(['π', 'S', 'A', 'B', 'C', 'D', 'E', 'F', 'G']);

const seriesInheritedFields = z.object({
  description: z.boolean(),
  review: z.boolean(),
  serieswordcount: z.boolean(),
  tags: z.boolean(),
  search_terms: z.boolean(),
  read_through: z.boolean(),
});
const inheritableFields = [
  'description',
  'review',
  'serieswordcount',
  'tags',
  'search_terms',
  'read_through',
] as const;

const reviews = defineCollection({
  loader: glob({ pattern: '*/index.md', base: './content/reviews' }),
  schema: ({ image: _image }) =>
   z.preprocess((value) => {
      const source =
        value && typeof value === 'object'
          ? (value as Record<string, unknown>)
          : {};
      const readThrough = source.read_through;
      const readThroughIsBlank =
        readThrough == null ||
        (typeof readThrough === 'string' && readThrough.trim() === '');

      return {
        ...source,
        // A blank YAML value (`read_through:`) parses as null. Normalize it
        // so the optional string schema accepts it and inheritance can apply.
        ...(readThroughIsBlank ? { read_through: undefined } : {}),
        _seriesInheritedFields: Object.fromEntries(
          inheritableFields.map((field) => {
            const isBlankReadThrough =
              field === 'read_through' && readThroughIsBlank;
            return [
              field,
              !Object.prototype.hasOwnProperty.call(source, field) ||
                isBlankReadThrough,
            ];
          }),
        ),
      };
    }, z.object({
      series_name: z.string().trim().min(1).optional(),
      series_order: z.number().int().positive().optional(),
      title: z.string(),
      name: z.string(),
      description: z.string().default(''),
      date: z.coerce.date(),
      read_on: z.coerce.date().optional(),
      auth: z.string(),
      categories: z.array(z.string()).default(['reviews']),
      review: REVIEW_TIER.default('G'),
      weight: z.number(),
      tags: z.array(z.string()).default([]),
      _seriesInheritedFields: seriesInheritedFields,
      recommended_books: z.array(
        z.object({
          slug: z.string().trim().min(1),
          comment: z.string().trim().min(1),
        }),
      ).max(4).optional(),
      serieswordcount: z.preprocess(
        (value) => {
          if (typeof value !== 'string') return value;
          const trimmed = value.trim();
          if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(trimmed)) return value;
          return Number(trimmed.replaceAll(',', ''));
        },
        z.number().int().positive()
      ).optional(),
      read_through: z.string().optional(),
      search_terms: z.string().default(''),
      aliases: z.array(z.string()).default([]),
      // The frontmatter uses Hugo's `links: { amazon: "...", audible: "..." }`
      // pattern. Zod v3 (Astro 5) takes the value schema only — passing a key
      // schema as the second arg becomes a no-op in older versions, so just
      // declare values are strings and let any well-formed key through.
      links: z.record(z.string()).default({}),
      video: z.string().optional(),
      images: z.array(z.string()).optional(),
      short_title: z.string().optional(),
      math: z.boolean().default(false),
    })),
});

const blogs = defineCollection({
  loader: glob({ pattern: '*/index.{md,mdx}', base: './content/blogs' }),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
    date: z.coerce.date(),
    categories: z.array(z.string()).default(['blog']),
    tags: z.array(z.string()).default([]),
    aliases: z.array(z.string()).default([]),
    images: z.array(z.string()).optional(),
    short_title: z.string().optional(),
    hide_description: z.boolean().default(false),
    math: z.boolean().default(false),
    layout: z.string().optional(),
    // `cascade._build` lives on a handful of older Hugo posts — it's only
    // consumed by Hugo, never by us, so accept any shape and forget it.
    cascade: z.unknown().optional(),
  }),
});

export const collections = { reviews, blogs };
