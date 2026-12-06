import { defineCollection, z } from 'astro:content';

const linkSchema = z.object({
  title: z.string(),
  url: z.string().url(),
  badge: z.string().optional(),
  desc: z.string().optional(),
});

const nodeSchema = z.object({
  id: z.string(),
  title: z.string(),
  kind: z.enum(['required', 'optional', 'alternative']),
  path: z.enum(['shared', 'from_zero', 'fast_track']),
  group: z.string(),
  prose: z.array(z.string()),
  links: z.array(linkSchema).default([]),
});

const guidesCollection = defineCollection({
  type: 'data',
  schema: z.object({
    slug: z.string(),
    pillarId: z.string(),
    pillarSlug: z.string().optional(),
    pillarTitle: z.string(),
    title: z.string(),
    titleEn: z.string().optional(),
    subtitle: z.string(),
    updatedLabel: z.string(),
    fromZeroLabel: z.string(),
    fastTrackLabel: z.string(),
    newsUrl: z.string().url().optional(),
    sections: z.array(
      z.object({
        id: z.string(),
        title: z.string(),
        badge: z.string(),
        badgeKind: z.enum(['required', 'optional']),
        html: z.string(),
        jumpTab: z.enum(['faqs', 'resources']).optional(),
        jumpLabel: z.string().optional(),
      })
    ),
    nodes: z.record(z.string(), nodeSchema),
    resources: z.object({
      tier1: z.array(linkSchema),
      tier2: z.array(linkSchema).default([]),
      tier3: z.array(linkSchema),
      tier4: z.array(linkSchema),
      tier4Notice: z.string().optional(),
      tier5: z.array(linkSchema).default([]),
    }),
    faqs: z.array(
      z.object({
        q: z.string(),
        aHtml: z.string(),
      })
    ),
  }),
});

export const collections = {
  guides: guidesCollection,
};
