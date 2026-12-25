import { z } from 'zod';
import { idSchema } from './common';

export const feedbackCategorySchema = z.enum(['idea', 'bug', 'other']);
export const feedbackStatusSchema = z.enum(['open', 'planned', 'in_progress', 'resolved']);
export const feedbackItemSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  description: z.string(),
  category: feedbackCategorySchema,
  status: feedbackStatusSchema,
  authorName: z.string(),
  canDelete: z.boolean().default(false),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export const feedbackListSchema = z.object({ items: z.array(feedbackItemSchema), canManage: z.boolean().default(false) });
export const createFeedbackRequestSchema = z.object({
  /** Client-generated: sending it again never makes a second item (ADR-025). */
  id: idSchema.optional(),
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(1000).default(''),
  category: feedbackCategorySchema.default('idea'),
});
export const updateFeedbackStatusRequestSchema = z.object({ status: feedbackStatusSchema });
export type FeedbackItemDto = z.infer<typeof feedbackItemSchema>;
export type FeedbackStatus = z.infer<typeof feedbackStatusSchema>;
export type CreateFeedbackRequest = z.infer<typeof createFeedbackRequestSchema>;
