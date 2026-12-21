import { z } from 'zod'
import { MAX_REQUEST_LENGTH, MIN_REQUEST_LENGTH } from '@/lib/constants'
import {
  DELIVERABLE_STATUSES,
  PREREQUISITE_IMPORTANCES,
  PREREQUISITE_STATUSES,
  PRIORITIES,
  READINESS_STATUSES,
  REQUIREMENT_CATEGORIES,
} from '@/lib/types'

export const analyzeRequestSchema = z.object({
  requestText: z
    .string({ message: "Paste your client's request as plain text." })
    .max(MAX_REQUEST_LENGTH + 2000, `Please keep the request under ${MAX_REQUEST_LENGTH.toLocaleString()} characters.`)
    .transform((value) => value.replace(/\r\n?/g, '\n').trim())
    .refine((value) => value.length > 0, { message: "Paste your client's request first." })
    .refine((value) => value.length >= MIN_REQUEST_LENGTH, {
      message: "That's a little short — paste at least a full sentence from your client.",
    })
    .refine((value) => value.length <= MAX_REQUEST_LENGTH, {
      message: `Please keep the request under ${MAX_REQUEST_LENGTH.toLocaleString()} characters.`,
    }),
})

const idSchema = z.string().min(1).max(80)
const prioritySchema = z.enum(PRIORITIES)
const categorySchema = z.enum(REQUIREMENT_CATEGORIES)
const statusSchema = z.enum(DELIVERABLE_STATUSES)

const evidenceSchema = z.object({
  text: z.string().max(2000),
  verified: z.boolean(),
  start: z.number().int().min(0).nullable(),
  end: z.number().int().min(0).nullable(),
  match: z.enum(['exact', 'normalized', 'fuzzy']).nullable().optional(),
})

const evidenceIssueSchema = z.object({
  code: z.enum(['quote-not-found', 'quote-approximate', 'quote-missing', 'quote-insufficient']),
  message: z.string().max(500),
  proposedQuote: z.string().max(2000).nullable(),
})

const evidenceStatusSchema = z.enum(['verified', 'unverified', 'missing'])

export const clientAnalysisSchema = z.object({
  projectTitle: z.string().max(200),
  projectOverview: z.string().max(6000),
  originalRequest: z.string().max(MAX_REQUEST_LENGTH),
  projectGoals: z.array(z.string().max(600)).max(30),
  confirmedRequirements: z
    .array(
      z.object({
        id: idSchema,
        title: z.string().max(300),
        description: z.string().max(4000),
        category: categorySchema,
        priority: prioritySchema,
        evidence: evidenceSchema.refine((value) => value.verified, {
          message: 'Confirmed requirements need a verified quotation from the original request.',
        }),
      }),
    )
    .max(100),
  unclearRequirements: z
    .array(
      z.object({
        id: idSchema,
        title: z.string().max(300),
        description: z.string().max(4000),
        suggestedClarification: z.string().max(2000),
        priority: prioritySchema,
        evidence: evidenceSchema.nullable(),
        evidenceStatus: evidenceStatusSchema.optional(),
        evidenceIssue: evidenceIssueSchema.nullable().optional(),
      }),
    )
    .max(100),
  missingDecisions: z
    .array(
      z.object({
        id: idSchema,
        title: z.string().max(300),
        description: z.string().max(4000),
        whyItMatters: z.string().max(4000),
        priority: prioritySchema,
      }),
    )
    .max(100),
  conflicts: z
    .array(
      z.object({
        id: idSchema,
        title: z.string().max(300),
        description: z.string().max(4000),
        quotes: z.array(evidenceSchema).max(6),
        resolutionQuestion: z.string().max(2000).nullable(),
      }),
    )
    .max(50),
  deliverables: z
    .array(
      z.object({
        id: idSchema,
        title: z.string().max(300),
        description: z.string().max(4000),
        status: statusSchema,
        sourceRequirementIds: z.array(idSchema).max(30),
      }),
    )
    .max(100),
  clarificationQuestions: z
    .array(
      z.object({
        id: idSchema,
        question: z.string().max(2000),
        reason: z.string().max(2000),
        priority: prioritySchema,
        relatedGapIds: z.array(idSchema).max(30),
      }),
    )
    .max(100),
  risks: z
    .array(
      z.object({
        id: idSchema,
        title: z.string().max(300),
        description: z.string().max(4000),
        relatedGapIds: z.array(idSchema).max(30),
      }),
    )
    .max(100),
  assumptionsToAvoid: z.array(z.string().max(600)).max(30),
  nextSteps: z.array(z.string().max(600)).max(30),
  suggestedRequirements: z
    .array(
      z.object({
        id: idSchema,
        title: z.string().max(300),
        description: z.string().max(4000),
        category: categorySchema,
        priority: prioritySchema,
        issue: evidenceIssueSchema,
        proposedQuote: z.string().max(2000).nullable(),
      }),
    )
    .max(100)
    .default([]),
  flaggedFindings: z
    .array(
      z.object({
        id: idSchema,
        kind: z.enum(['conflict']),
        title: z.string().max(300),
        description: z.string().max(4000),
        priority: prioritySchema,
        issue: evidenceIssueSchema,
        proposedQuotes: z.array(z.string().max(2000)).max(10),
      }),
    )
    .max(50)
    .default([]),
  analyzedAt: z.string().max(64),
  model: z.string().max(120),
  unverifiedEvidenceCount: z.number().int().min(0).max(5000),
  buildReadiness: z
    .object({
      score: z.number().int().min(0).max(100).nullable(),
      status: z.enum(READINESS_STATUSES),
      summary: z.string().max(1000),
      prerequisites: z
        .array(
          z.object({
            id: idSchema,
            name: z.string().max(300),
            description: z.string().max(2000),
            status: z.enum(PREREQUISITE_STATUSES),
            importance: z.enum(PREREQUISITE_IMPORTANCES),
            reason: z.string().max(2000),
            evidence: evidenceSchema.nullable(),
            recommendedAction: z.string().max(1000),
          }),
        )
        .max(40),
      blockers: z
        .array(
          z.object({
            id: idSchema,
            name: z.string().max(300),
            status: z.enum(['partially_defined', 'missing']),
            reason: z.string().max(2000),
            recommendedAction: z.string().max(1000),
          }),
        )
        .max(40),
    })
    .optional(),
})

export const createBriefSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1).max(160).optional(),
  originalRequest: z.string().trim().min(1).max(MAX_REQUEST_LENGTH),
  analysis: clientAnalysisSchema,
})

export const briefSectionSchema = z.object({
  id: idSchema,
  title: z.string().max(200),
  content: z.string().max(20_000),
})

export const updateBriefSchema = z
  .object({
    title: z.string().trim().min(1, 'A brief needs a title.').max(160).optional(),
    editedBrief: z
      .object({
        sections: z.array(briefSectionSchema).max(60),
      })
      .optional(),
  })
  .refine((value) => value.title !== undefined || value.editedBrief !== undefined, {
    message: 'Nothing to update.',
  })

export const checklistItemSchema = z.object({
  id: idSchema,
  title: z.string().trim().min(1, 'Every checklist item needs a title.').max(300),
  description: z.string().max(4000),
  status: statusSchema,
  isCompleted: z.boolean(),
  notes: z.string().max(6000),
  sourceRequirementIds: z.array(idSchema).max(30),
  sortOrder: z.number().int().min(0).max(10_000),
})

function uniqueIds(items: Array<{ id: string }>) {
  return new Set(items.map((item) => item.id)).size === items.length
}

const uniqueIdsMessage = { message: 'Item ids must be unique within the list.' }

export const checklistPayloadSchema = z.object({
  items: z.array(checklistItemSchema).max(200).refine(uniqueIds, uniqueIdsMessage),
})

export const questionItemSchema = z.object({
  id: idSchema,
  question: z.string().trim().min(1, 'Every question needs text.').max(1000),
  reason: z.string().max(2000),
  priority: prioritySchema,
  relatedGapIds: z.array(idSchema).max(30),
  sortOrder: z.number().int().min(0).max(10_000),
})

export const questionsPayloadSchema = z.object({
  items: z.array(questionItemSchema).max(200).refine(uniqueIds, uniqueIdsMessage),
})

export const briefIdSchema = z.string().uuid()
