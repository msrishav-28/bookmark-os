import { z } from 'zod';

export const categories = ['roles', 'hackathons', 'tools', 'resources', 'unsorted'] as const;
export const statuses = ['saved', 'applied', 'interviewing', 'closed'] as const;
export const categorySchema = z.enum(categories);
export const statusSchema = z.enum(statuses);
export type Category = z.infer<typeof categorySchema>;
export type RoleStatus = z.infer<typeof statusSchema>;

export const idSchema = z.string().refine(
  value => /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= BigInt('9223372036854775807'),
  'Invalid record ID.',
);
export const textField = z.string().max(2000).nullable();
export const safeUrl = z.string().max(2048).url().refine(value => {
  const url = new URL(value);
  return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
}, 'Use an http or https link without embedded credentials.').nullable();
export const deadlineSchema = z.union([z.iso.date(), z.iso.datetime({ offset: true })]).nullable();

export const roleSchema = z.object({
  company: textField, title: textField, location: textField, remote: z.boolean().nullable(),
  stipend: textField, eligibility: textField, apply_link: safeUrl, deadline: deadlineSchema, poster_handle: textField,
}).strict();

export const hackathonSchema = z.object({
  event_name: textField, mode: z.enum(['online', 'offline', 'hybrid']).nullable(), reg_deadline: deadlineSchema,
  event_dates: z.array(z.union([z.iso.date(), z.iso.datetime({ offset: true })])).max(30).nullable(),
  prize: textField, team_size: z.number().int().positive().max(10000).nullable(), link: safeUrl,
}).strict();

export const toolSchema = z.object({
  name: textField, pricing_model: z.enum(['free', 'freemium', 'paid', 'open_source', 'trial']).nullable(),
  url: safeUrl, one_line_desc: textField,
}).strict();

export const resourceSchema = z.object({
  topic_tags: z.array(z.string().min(1).max(80)).max(20).nullable(),
  type: z.enum(['thread', 'article', 'repo', 'video', 'other']).nullable(),
  skill_level: z.enum(['beginner', 'intermediate', 'advanced']).nullable(),
}).strict();

export function hasDetailContent(details: Record<string, unknown> | null): boolean {
  if (!details) return false;
  return Object.values(details).some(value => (Array.isArray(value) ? value.length > 0 : value !== null && value !== ''));
}

export const classificationSchema = z.object({
  category: categorySchema, confidence: z.number().min(0).max(1),
  roles: roleSchema.nullable(), hackathons: hackathonSchema.nullable(), tools: toolSchema.nullable(), resources: resourceSchema.nullable(),
}).strict().refine(
  data => data.category === 'unsorted' || (data[data.category] !== null && hasDetailContent(data[data.category])),
  'Selected category needs at least one detail field.',
);
export type Classification = z.infer<typeof classificationSchema>;

export const bookmarkSchema = z.object({
  id: z.string(), x_post_id: z.string(), text: z.string(), author_handle: z.string().nullable(),
  media_urls: z.array(z.string()).default([]),
  quoted_text: z.string().nullable().default(null),
  quoted_author: z.string().nullable().default(null),
  category: categorySchema.nullable(), confidence_score: z.number().nullable(),
  imported_at: z.string(), published_at: z.string().nullable(), manual_override: z.boolean(),
  archived_at: z.string().nullable(), keep_active: z.boolean(), is_archived: z.boolean(),
  classification_state: z.string(), embedding_state: z.string(), last_error: z.string().nullable(),
  version: z.number(), status: statusSchema,
  roles: roleSchema.nullable(), hackathons: hackathonSchema.nullable(), tools: toolSchema.nullable(), resources: resourceSchema.nullable(),
});
export type Bookmark = z.infer<typeof bookmarkSchema>;

export const userSchema = z.object({
  id: z.string(), x_user_id: z.string(), handle: z.string(), timezone: z.string(),
  graduation_year: z.number(), last_synced_at: z.string().nullable(),
});
export type User = z.infer<typeof userSchema>;

export const settingsSchema = z.object({
  graduation_year: z.number().int().min(2000).max(2100),
  timezone: z.string().max(100).regex(/^(UTC|[A-Za-z_]+(?:\/[A-Za-z_+\-0-9]+){1,2})$/).refine(value => {
    try { new Intl.DateTimeFormat('en', { timeZone: value }); return true; } catch { return false; }
  }, 'Choose a valid timezone.'),
}).strict();

export const editSchema = z.object({
  version: z.number().int().nonnegative(), category: categorySchema,
  roles: roleSchema.nullable(), hackathons: hackathonSchema.nullable(), tools: toolSchema.nullable(), resources: resourceSchema.nullable(),
}).strict().refine(
  data => data.category === 'unsorted' || (data[data.category] !== null && hasDetailContent(data[data.category])),
  'Selected category needs at least one detail field.',
);

export const mutationSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('edit'), data: editSchema }).strict(),
  z.object({ action: z.literal('status'), status: statusSchema, version: z.number().int().nonnegative() }).strict(),
  z.object({ action: z.enum(['archive', 'restore', 'retry']), version: z.number().int().nonnegative() }).strict(),
]);

export const deleteSchema = z.object({ version: z.number().int().nonnegative() }).strict();

export const listSchema = z.object({
  category: categorySchema.optional(), q: z.string().max(300).default(''),
  view: z.enum(['active', 'archive', 'review', 'all']).default('active'),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  status: statusSchema.optional(),
  eligibility: z.enum(['matching', 'unknown', 'non-matching']).optional(),
  mode: z.enum(['online', 'offline', 'hybrid']).optional(),
  pricing: z.enum(['free', 'freemium', 'paid', 'open_source', 'trial']).optional(),
  level: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  type: z.enum(['thread', 'article', 'repo', 'video', 'other']).optional(),
  failedOnly: z.coerce.boolean().optional(),
});

export const jobSchema = z.object({
  id: z.string(),
  phase: z.enum(['sync', 'classify', 'embed', 'complete']),
  state: z.enum(['pending', 'running', 'waiting', 'failed', 'complete']),
  mode: z.enum(['incremental', 'full']).default('incremental'),
  imported: z.number(),
  processed: z.number(),
  skipped: z.number().default(0),
  last_error: z.string().nullable(),
  updated_at: z.string(),
  next_attempt_at: z.string(),
});
export type Job = z.infer<typeof jobSchema>;

export const syncStartSchema = z.object({
  mode: z.enum(['incremental', 'full']).default('incremental'),
}).strict();
