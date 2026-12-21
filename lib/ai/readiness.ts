import type {
  BuildBlocker,
  BuildPrerequisite,
  BuildReadiness,
  PrerequisiteImportance,
  PrerequisiteStatus,
  ReadinessStatus,
} from '@/lib/types'

const COMPLETION_VALUE: Record<Exclude<PrerequisiteStatus, 'not_applicable'>, number> = {
  confirmed: 1,
  partially_defined: 0.5,
  missing: 0,
}

const IMPORTANCE_WEIGHT: Record<PrerequisiteImportance, number> = {
  critical: 5,
  important: 3,
  optional: 1,
}

export const READINESS_STATUS_LABELS: Record<ReadinessStatus, string> = {
  ready_to_build: 'Ready to Build',
  ready_with_dependencies: 'Ready with Dependencies',
  not_ready_to_build: 'Not Ready to Build',
}

/**
 * Deterministically calculates Project Build Readiness (%) and status from
 * verified prerequisites. Never relies on an LLM-invented percentage.
 */
export function calculateBuildReadiness(prerequisites: BuildPrerequisite[]): BuildReadiness {
  const applicable = prerequisites.filter((item) => item.status !== 'not_applicable')

  if (applicable.length === 0) {
    return {
      score: null,
      status: 'not_ready_to_build',
      summary: 'Insufficient project information to evaluate build readiness.',
      prerequisites,
      blockers: [],
    }
  }

  let weightedSum = 0
  let totalWeight = 0

  for (const item of applicable) {
    const weight = IMPORTANCE_WEIGHT[item.importance]
    const completion = COMPLETION_VALUE[item.status as Exclude<PrerequisiteStatus, 'not_applicable'>]
    weightedSum += weight * completion
    totalWeight += weight
  }

  const score = totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 100) : null

  const criticalIncomplete = applicable.filter(
    (item) =>
      item.importance === 'critical' &&
      (item.status === 'missing' || item.status === 'partially_defined'),
  )
  const nonCriticalIncomplete = applicable.filter(
    (item) =>
      item.importance !== 'critical' &&
      (item.status === 'missing' || item.status === 'partially_defined'),
  )

  let status: ReadinessStatus
  let summary: string

  if (criticalIncomplete.length > 0) {
    status = 'not_ready_to_build'
    summary = `${criticalIncomplete.length} critical prerequisite${criticalIncomplete.length === 1 ? ' is' : 's are'} missing or insufficiently defined and must be resolved before building.`
  } else if (nonCriticalIncomplete.length > 0) {
    status = 'ready_with_dependencies'
    summary = `No critical blockers remain, though ${nonCriticalIncomplete.length} important or optional detail${nonCriticalIncomplete.length === 1 ? '' : 's'} still need confirmation.`
  } else {
    status = 'ready_to_build'
    summary = 'All critical and supporting prerequisites are confirmed. Ready to begin implementation.'
  }

  const blockers: BuildBlocker[] = criticalIncomplete.map((item) => ({
    id: item.id,
    name: item.name,
    status: item.status === 'partially_defined' ? 'partially_defined' : 'missing',
    reason: item.reason,
    recommendedAction: item.recommendedAction,
  }))

  return {
    score,
    status,
    summary,
    prerequisites,
    blockers,
  }
}
