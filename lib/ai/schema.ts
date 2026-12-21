import { z } from 'zod'
import {
  PREREQUISITE_IMPORTANCES,
  PREREQUISITE_STATUSES,
  PRIORITIES,
  REQUIREMENT_CATEGORIES,
} from '@/lib/types'

const prioritySchema = z.enum(PRIORITIES)
const categorySchema = z.enum(REQUIREMENT_CATEGORIES)
const prerequisiteStatusSchema = z.enum(PREREQUISITE_STATUSES)
const prerequisiteImportanceSchema = z.enum(PREREQUISITE_IMPORTANCES)

const confirmedRequirementSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  evidence: z.string().nullable(),
  category: categorySchema,
  priority: prioritySchema,
})

const unclearRequirementSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  evidence: z.string().nullable(),
  suggestedClarification: z.string(),
  priority: prioritySchema,
})

const missingDecisionSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  whyItMatters: z.string(),
  priority: prioritySchema,
})

const conflictSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  evidenceQuotes: z.array(z.string()),
  resolutionQuestion: z.string().nullable(),
})

const deliverableSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  status: z.enum(['confirmed', 'proposed']),
  sourceRequirementIds: z.array(z.string()),
})

const clarificationQuestionSchema = z.object({
  id: z.string(),
  question: z.string(),
  reason: z.string(),
  priority: prioritySchema,
  relatedGapIds: z.array(z.string()),
})

const riskSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  relatedGapIds: z.array(z.string()),
})

const buildPrerequisiteSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  status: prerequisiteStatusSchema,
  importance: prerequisiteImportanceSchema,
  reason: z.string(),
  evidence: z.string().nullable(),
  recommendedAction: z.string(),
})

/** Shape the model must return. Validated before anything reaches the client. */
export const aiAnalysisSchema = z.object({
  projectTitle: z.string(),
  projectOverview: z.string(),
  projectGoals: z.array(z.string()),
  confirmedRequirements: z.array(confirmedRequirementSchema),
  unclearRequirements: z.array(unclearRequirementSchema),
  missingDecisions: z.array(missingDecisionSchema),
  conflicts: z.array(conflictSchema),
  deliverables: z.array(deliverableSchema),
  clarificationQuestions: z.array(clarificationQuestionSchema),
  risks: z.array(riskSchema),
  assumptionsToAvoid: z.array(z.string()),
  nextSteps: z.array(z.string()),
  buildPrerequisites: z.array(buildPrerequisiteSchema),
})

export type AiAnalysisOutput = z.infer<typeof aiAnalysisSchema>

const stringArray = { type: 'array', items: { type: 'string' } } as const

/**
 * Strict JSON schema for Groq structured outputs. Every object needs
 * `additionalProperties: false` and a complete `required` list.
 */
export const ANALYSIS_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'projectTitle',
    'projectOverview',
    'projectGoals',
    'confirmedRequirements',
    'unclearRequirements',
    'missingDecisions',
    'conflicts',
    'deliverables',
    'clarificationQuestions',
    'risks',
    'assumptionsToAvoid',
    'nextSteps',
    'buildPrerequisites',
  ],
  properties: {
    projectTitle: { type: 'string' },
    projectOverview: { type: 'string' },
    projectGoals: stringArray,
    confirmedRequirements: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'title', 'description', 'evidence', 'category', 'priority'],
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          evidence: { type: ['string', 'null'] },
          category: { type: 'string', enum: [...REQUIREMENT_CATEGORIES] },
          priority: { type: 'string', enum: [...PRIORITIES] },
        },
      },
    },
    unclearRequirements: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'title', 'description', 'evidence', 'suggestedClarification', 'priority'],
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          evidence: { type: ['string', 'null'] },
          suggestedClarification: { type: 'string' },
          priority: { type: 'string', enum: [...PRIORITIES] },
        },
      },
    },
    missingDecisions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'title', 'description', 'whyItMatters', 'priority'],
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          whyItMatters: { type: 'string' },
          priority: { type: 'string', enum: [...PRIORITIES] },
        },
      },
    },
    conflicts: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'title', 'description', 'evidenceQuotes', 'resolutionQuestion'],
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          evidenceQuotes: stringArray,
          resolutionQuestion: { type: ['string', 'null'] },
        },
      },
    },
    deliverables: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'title', 'description', 'status', 'sourceRequirementIds'],
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          status: { type: 'string', enum: ['confirmed', 'proposed'] },
          sourceRequirementIds: stringArray,
        },
      },
    },
    clarificationQuestions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'question', 'reason', 'priority', 'relatedGapIds'],
        properties: {
          id: { type: 'string' },
          question: { type: 'string' },
          reason: { type: 'string' },
          priority: { type: 'string', enum: [...PRIORITIES] },
          relatedGapIds: stringArray,
        },
      },
    },
    risks: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'title', 'description', 'relatedGapIds'],
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          relatedGapIds: stringArray,
        },
      },
    },
    assumptionsToAvoid: stringArray,
    nextSteps: stringArray,
    buildPrerequisites: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'id',
          'name',
          'description',
          'status',
          'importance',
          'reason',
          'evidence',
          'recommendedAction',
        ],
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          description: { type: 'string' },
          status: { type: 'string', enum: [...PREREQUISITE_STATUSES] },
          importance: { type: 'string', enum: [...PREREQUISITE_IMPORTANCES] },
          reason: { type: 'string' },
          evidence: { type: ['string', 'null'] },
          recommendedAction: { type: 'string' },
        },
      },
    },
  },
} as const
