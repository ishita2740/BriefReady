export const REQUIREMENT_CATEGORIES = [
  'goal',
  'feature',
  'functional',
  'non-functional',
  'deliverable',
  'platform',
  'constraint',
  'timeline',
  'budget',
  'responsibility',
  'technical',
  'other',
] as const

export type RequirementCategory = (typeof REQUIREMENT_CATEGORIES)[number]

export const CATEGORY_LABELS: Record<RequirementCategory, string> = {
  goal: 'Goal',
  feature: 'Feature',
  functional: 'Functional',
  'non-functional': 'Non-functional',
  deliverable: 'Deliverable',
  platform: 'Platform',
  constraint: 'Constraint',
  timeline: 'Timeline',
  budget: 'Budget',
  responsibility: 'Client responsibility',
  technical: 'Technical',
  other: 'Other',
}

export const PRIORITIES = ['high', 'medium', 'low'] as const

export type Priority = (typeof PRIORITIES)[number]

export const PRIORITY_LABELS: Record<Priority, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

export const DELIVERABLE_STATUSES = ['confirmed', 'proposed'] as const

export type DeliverableStatus = (typeof DELIVERABLE_STATUSES)[number]

export const PREREQUISITE_STATUSES = ['confirmed', 'partially_defined', 'missing', 'not_applicable'] as const

export type PrerequisiteStatus = (typeof PREREQUISITE_STATUSES)[number]

export const PREREQUISITE_IMPORTANCES = ['critical', 'important', 'optional'] as const

export type PrerequisiteImportance = (typeof PREREQUISITE_IMPORTANCES)[number]

export const READINESS_STATUSES = ['ready_to_build', 'ready_with_dependencies', 'not_ready_to_build'] as const

export type ReadinessStatus = (typeof READINESS_STATUSES)[number]

export type BuildPrerequisite = {
  id: string
  name: string
  description: string
  status: PrerequisiteStatus
  importance: PrerequisiteImportance
  reason: string
  evidence: EvidenceQuote | null
  recommendedAction: string
}

export type BuildBlocker = {
  id: string
  name: string
  status: 'partially_defined' | 'missing'
  reason: string
  recommendedAction: string
}

export type BuildReadiness = {
  score: number | null
  status: ReadinessStatus
  summary: string
  prerequisites: BuildPrerequisite[]
  blockers: BuildBlocker[]
}

export type EvidenceMatchKind = 'exact' | 'normalized' | 'fuzzy'

export type EvidenceQuote = {
  text: string
  verified: boolean
  start: number | null
  end: number | null
  match?: EvidenceMatchKind | null
}

export type EvidenceStatus = 'verified' | 'unverified' | 'missing'

export type EvidenceIssueCode = 'quote-not-found' | 'quote-approximate' | 'quote-missing' | 'quote-insufficient'

/** Explains why a finding is flagged instead of being shown as evidence-backed. */
export type EvidenceIssue = {
  code: EvidenceIssueCode
  message: string
  proposedQuote: string | null
}

export type ConfirmedRequirement = {
  id: string
  title: string
  description: string
  category: RequirementCategory
  priority: Priority
  evidence: EvidenceQuote
}

export type UnclearRequirement = {
  id: string
  title: string
  description: string
  suggestedClarification: string
  priority: Priority
  evidence: EvidenceQuote | null
  evidenceStatus?: EvidenceStatus
  evidenceIssue?: EvidenceIssue | null
}

/** An inferred requirement whose quotation could not be verified, so it is never shown as confirmed. */
export type SuggestedRequirement = {
  id: string
  title: string
  description: string
  category: RequirementCategory
  priority: Priority
  issue: EvidenceIssue
  proposedQuote: string | null
}

/** A finding that could not be verified (for example a conflict missing one side of its evidence). */
export type FlaggedFinding = {
  id: string
  kind: 'conflict'
  title: string
  description: string
  priority: Priority
  issue: EvidenceIssue
  proposedQuotes: string[]
}

export type MissingDecision = {
  id: string
  title: string
  description: string
  whyItMatters: string
  priority: Priority
}

export type Conflict = {
  id: string
  title: string
  description: string
  quotes: EvidenceQuote[]
  resolutionQuestion: string | null
}

export type Deliverable = {
  id: string
  title: string
  description: string
  status: DeliverableStatus
  sourceRequirementIds: string[]
}

export type ClarificationQuestion = {
  id: string
  question: string
  reason: string
  priority: Priority
  relatedGapIds: string[]
}

export type Risk = {
  id: string
  title: string
  description: string
  relatedGapIds: string[]
}

export type AnalysisResult = {
  projectTitle: string
  projectOverview: string
  originalRequest: string
  projectGoals: string[]
  confirmedRequirements: ConfirmedRequirement[]
  unclearRequirements: UnclearRequirement[]
  missingDecisions: MissingDecision[]
  conflicts: Conflict[]
  deliverables: Deliverable[]
  clarificationQuestions: ClarificationQuestion[]
  risks: Risk[]
  assumptionsToAvoid: string[]
  nextSteps: string[]
  suggestedRequirements: SuggestedRequirement[]
  flaggedFindings: FlaggedFinding[]
  buildReadiness?: BuildReadiness
  analyzedAt: string
  model: string
  unverifiedEvidenceCount: number
}

export type BriefSection = {
  id: string
  title: string
  content: string
}

export type EditedBrief = {
  sections: BriefSection[]
  updatedAt: string
}

export type ChecklistItem = {
  id: string
  title: string
  description: string
  status: DeliverableStatus
  isCompleted: boolean
  notes: string
  sourceRequirementIds: string[]
  sortOrder: number
}

export type QuestionItem = {
  id: string
  question: string
  reason: string
  priority: Priority
  relatedGapIds: string[]
  sortOrder: number
}

export type BriefCounts = {
  confirmed: number
  unclear: number
  missing: number
  conflicts: number
  questions: number
  checklistTotal: number
  checklistDone: number
}

export type BriefSummary = {
  id: string
  title: string
  createdAt: string
  updatedAt: string
  counts: BriefCounts
}

export type BriefRecord = {
  id: string
  title: string
  originalRequest: string
  analysis: AnalysisResult
  editedBrief: EditedBrief | null
  checklist: ChecklistItem[]
  questions: QuestionItem[]
  createdAt: string
  updatedAt: string
}

export type StorageMode = 'database' | 'browser'

export type ApiErrorCode =
  | 'INVALID_INPUT'
  | 'VALIDATION_FAILED'
  | 'FORBIDDEN'
  | 'RATE_LIMITED'
  | 'NETWORK_ERROR'
  | 'AI_AUTH_FAILED'
  | 'AI_FORBIDDEN'
  | 'AI_TIMEOUT'
  | 'AI_UNAVAILABLE'
  | 'AI_RATE_LIMITED'
  | 'AI_INVALID_OUTPUT'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'STORAGE_UNAVAILABLE'
  | 'DATABASE_ERROR'
  | 'INTERNAL_ERROR'

export type ApiFailure = {
  ok: false
  error: { code: ApiErrorCode; message: string }
}

export type BriefGap = {
  id: string
  title: string
  kind: 'unclear' | 'missing' | 'conflict'
  priority: Priority
}
