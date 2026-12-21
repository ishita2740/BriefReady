import { boolean, index, integer, jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import type { AnalysisResult, EditedBrief } from '@/lib/types'

export const briefs = pgTable(
  'briefs',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id').notNull(),
    title: text('title').notNull(),
    originalRequest: text('original_request').notNull(),
    aiAnalysis: jsonb('ai_analysis').$type<AnalysisResult>().notNull(),
    editedBrief: jsonb('edited_brief').$type<EditedBrief | null>(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('briefs_owner_updated_idx').on(table.ownerId, table.updatedAt)],
)

export const checklistItems = pgTable(
  'checklist_items',
  {
    id: text('id').primaryKey(),
    briefId: text('brief_id')
      .notNull()
      .references(() => briefs.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    status: text('status').notNull().default('proposed'),
    isCompleted: boolean('is_completed').notNull().default(false),
    notes: text('notes').notNull().default(''),
    sourceRequirementIds: jsonb('source_requirement_ids').$type<string[]>().notNull().default([]),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('checklist_items_brief_idx').on(table.briefId, table.sortOrder)],
)

export const clarificationQuestions = pgTable(
  'clarification_questions',
  {
    id: text('id').primaryKey(),
    briefId: text('brief_id')
      .notNull()
      .references(() => briefs.id, { onDelete: 'cascade' }),
    question: text('question').notNull(),
    reason: text('reason').notNull().default(''),
    priority: text('priority').notNull().default('medium'),
    relatedGapIds: jsonb('related_gap_ids').$type<string[]>().notNull().default([]),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('clarification_questions_brief_idx').on(table.briefId, table.sortOrder)],
)
