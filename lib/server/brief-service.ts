import { randomUUID } from 'node:crypto'
import { and, asc, desc, eq, inArray } from 'drizzle-orm'
import { buildInitialChecklist, buildInitialQuestions } from '@/lib/brief/builder'
import { getDb } from '@/lib/db'
import { briefs, checklistItems, clarificationQuestions } from '@/lib/db/schema'
import {
  PRIORITIES,
  type AnalysisResult,
  type BriefSummary,
  type BriefRecord,
  type ChecklistItem,
  type EditedBrief,
  type Priority,
  type QuestionItem,
} from '@/lib/types'

type BriefRow = typeof briefs.$inferSelect
type ChecklistRow = typeof checklistItems.$inferSelect
type QuestionRow = typeof clarificationQuestions.$inferSelect

export class BriefConflictError extends Error {
  constructor() {
    super('A brief with that id already exists.')
    this.name = 'BriefConflictError'
  }
}

export class BriefItemConflictError extends Error {
  constructor() {
    super('An item id in this payload already exists on another brief.')
    this.name = 'BriefItemConflictError'
  }
}

/** Drizzle wraps driver errors, so walk the cause chain for Postgres unique violations. */
function isUniqueViolation(error: unknown) {
  let current: unknown = error
  for (let depth = 0; depth < 4 && current; depth++) {
    const candidate = current as { code?: string; message?: string; cause?: unknown }
    if (candidate.code === '23505') return true
    if (typeof candidate.message === 'string' && candidate.message.includes('duplicate key value')) return true
    current = candidate.cause
  }
  return false
}

function toIso(value: Date | string) {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString()
}

function mapChecklistRow(row: ChecklistRow): ChecklistItem {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status === 'confirmed' ? 'confirmed' : 'proposed',
    isCompleted: row.isCompleted,
    notes: row.notes,
    sourceRequirementIds: Array.isArray(row.sourceRequirementIds) ? row.sourceRequirementIds : [],
    sortOrder: row.sortOrder,
  }
}

function mapQuestionRow(row: QuestionRow): QuestionItem {
  return {
    id: row.id,
    question: row.question,
    reason: row.reason,
    priority: PRIORITIES.includes(row.priority as Priority) ? (row.priority as Priority) : 'medium',
    relatedGapIds: Array.isArray(row.relatedGapIds) ? row.relatedGapIds : [],
    sortOrder: row.sortOrder,
  }
}

function mapBriefRow(row: BriefRow, checklist: ChecklistItem[], questions: QuestionItem[]): BriefRecord {
  return {
    id: row.id,
    title: row.title,
    originalRequest: row.originalRequest,
    analysis: row.aiAnalysis,
    editedBrief: row.editedBrief ?? null,
    checklist,
    questions,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  }
}

export async function listBriefs(ownerId: string): Promise<BriefSummary[]> {
  const db = getDb()
  if (!db) return []

  const rows = await db
    .select({
      id: briefs.id,
      title: briefs.title,
      createdAt: briefs.createdAt,
      updatedAt: briefs.updatedAt,
      aiAnalysis: briefs.aiAnalysis,
    })
    .from(briefs)
    .where(eq(briefs.ownerId, ownerId))
    .orderBy(desc(briefs.updatedAt))
    .limit(200)

  if (rows.length === 0) return []

  const ids = rows.map((row) => row.id)
  const [checklistRows, questionRows] = await Promise.all([
    db
      .select({ briefId: checklistItems.briefId, isCompleted: checklistItems.isCompleted })
      .from(checklistItems)
      .where(inArray(checklistItems.briefId, ids)),
    db
      .select({ briefId: clarificationQuestions.briefId })
      .from(clarificationQuestions)
      .where(inArray(clarificationQuestions.briefId, ids)),
  ])

  const checklistByBrief = new Map<string, { total: number; done: number }>()
  for (const row of checklistRows) {
    const entry = checklistByBrief.get(row.briefId) ?? { total: 0, done: 0 }
    entry.total += 1
    if (row.isCompleted) entry.done += 1
    checklistByBrief.set(row.briefId, entry)
  }

  const questionsByBrief = new Map<string, number>()
  for (const row of questionRows) {
    questionsByBrief.set(row.briefId, (questionsByBrief.get(row.briefId) ?? 0) + 1)
  }

  return rows.map((row) => {
    const checklist = checklistByBrief.get(row.id) ?? { total: 0, done: 0 }
    const analysis = row.aiAnalysis as AnalysisResult
    return {
      id: row.id,
      title: row.title,
      createdAt: toIso(row.createdAt),
      updatedAt: toIso(row.updatedAt),
      counts: {
        confirmed: analysis.confirmedRequirements.filter((item) => item.evidence?.verified).length,
        unclear: analysis.unclearRequirements.length,
        missing: analysis.missingDecisions.length,
        conflicts: analysis.conflicts.length,
        questions: questionsByBrief.get(row.id) ?? 0,
        checklistTotal: checklist.total,
        checklistDone: checklist.done,
      },
    }
  })
}

export async function getBriefRecord(ownerId: string, briefId: string): Promise<BriefRecord | null> {
  const db = getDb()
  if (!db) return null

  const [row] = await db
    .select()
    .from(briefs)
    .where(and(eq(briefs.id, briefId), eq(briefs.ownerId, ownerId)))
    .limit(1)
  if (!row) return null

  const [checklistRows, questionRows] = await Promise.all([
    db
      .select()
      .from(checklistItems)
      .where(eq(checklistItems.briefId, briefId))
      .orderBy(asc(checklistItems.sortOrder)),
    db
      .select()
      .from(clarificationQuestions)
      .where(eq(clarificationQuestions.briefId, briefId))
      .orderBy(asc(clarificationQuestions.sortOrder)),
  ])

  return mapBriefRow(row, checklistRows.map(mapChecklistRow), questionRows.map(mapQuestionRow))
}

export type CreateBriefInput = {
  id?: string
  title?: string
  originalRequest: string
  analysis: AnalysisResult
}

export async function createBrief(ownerId: string, input: CreateBriefInput): Promise<BriefRecord> {
  const db = getDb()
  if (!db) throw new Error('Database is not configured.')

  const briefId = input.id ?? randomUUID()
  const analysis: AnalysisResult = { ...input.analysis, originalRequest: input.originalRequest }
  const title = (input.title || analysis.projectTitle || 'Untitled client request').slice(0, 160)
  const checklist = buildInitialChecklist(analysis)
  const questions = buildInitialQuestions(analysis)

  try {
    await db.transaction(async (tx) => {
      const [existing] = await tx.select({ id: briefs.id }).from(briefs).where(eq(briefs.id, briefId)).limit(1)
      if (existing) throw new BriefConflictError()

      await tx.insert(briefs).values({
        id: briefId,
        ownerId,
        title,
        originalRequest: input.originalRequest,
        aiAnalysis: analysis,
      })

      if (checklist.length) {
        await tx.insert(checklistItems).values(
          checklist.map((item) => ({
            id: item.id,
            briefId,
            title: item.title,
            description: item.description,
            status: item.status,
            isCompleted: item.isCompleted,
            notes: item.notes,
            sourceRequirementIds: item.sourceRequirementIds,
            sortOrder: item.sortOrder,
          })),
        )
      }

      if (questions.length) {
        await tx.insert(clarificationQuestions).values(
          questions.map((item) => ({
            id: item.id,
            briefId,
            question: item.question,
            reason: item.reason,
            priority: item.priority,
            relatedGapIds: item.relatedGapIds,
            sortOrder: item.sortOrder,
          })),
        )
      }
    })
  } catch (error) {
    if (isUniqueViolation(error)) throw new BriefConflictError()
    throw error
  }

  const created = await getBriefRecord(ownerId, briefId)
  if (!created) throw new Error('Brief was not found after creation.')
  return created
}

export type UpdateBriefPatch = {
  title?: string
  editedBrief?: { sections: EditedBrief['sections'] }
}

export async function updateBrief(ownerId: string, briefId: string, patch: UpdateBriefPatch) {
  const db = getDb()
  if (!db) return null

  const now = new Date()
  const values: Partial<typeof briefs.$inferInsert> = { updatedAt: now }
  if (patch.title !== undefined) values.title = patch.title
  if (patch.editedBrief !== undefined) {
    values.editedBrief = { sections: patch.editedBrief.sections, updatedAt: now.toISOString() }
  }

  const [updated] = await db
    .update(briefs)
    .set(values)
    .where(and(eq(briefs.id, briefId), eq(briefs.ownerId, ownerId)))
    .returning({ id: briefs.id, updatedAt: briefs.updatedAt })

  return updated ? { id: updated.id, updatedAt: toIso(updated.updatedAt) } : null
}

export async function deleteBrief(ownerId: string, briefId: string) {
  const db = getDb()
  if (!db) return false

  const [deleted] = await db
    .delete(briefs)
    .where(and(eq(briefs.id, briefId), eq(briefs.ownerId, ownerId)))
    .returning({ id: briefs.id })
  return Boolean(deleted)
}

export async function replaceChecklist(
  ownerId: string,
  briefId: string,
  items: ChecklistItem[],
): Promise<ChecklistItem[] | null> {
  const db = getDb()
  if (!db) return null

  const now = new Date()
  try {
    return await db.transaction(async (tx) => {
      const [owned] = await tx
        .select({ id: briefs.id })
        .from(briefs)
        .where(and(eq(briefs.id, briefId), eq(briefs.ownerId, ownerId)))
        .limit(1)
        .for('update')
      if (!owned) return null

      await tx.delete(checklistItems).where(eq(checklistItems.briefId, briefId))

      if (items.length) {
        await tx.insert(checklistItems).values(
          items.map((item, index) => ({
            id: item.id,
            briefId,
            title: item.title,
            description: item.description,
            status: item.status,
            isCompleted: item.isCompleted,
            notes: item.notes,
            sourceRequirementIds: item.sourceRequirementIds,
            sortOrder: index,
            createdAt: now,
            updatedAt: now,
          })),
        )
      }

      await tx.update(briefs).set({ updatedAt: now }).where(eq(briefs.id, briefId))
      return items.map((item, index) => ({ ...item, sortOrder: index }))
    })
  } catch (error) {
    if (isUniqueViolation(error)) throw new BriefItemConflictError()
    throw error
  }
}

export async function replaceQuestions(
  ownerId: string,
  briefId: string,
  items: QuestionItem[],
): Promise<QuestionItem[] | null> {
  const db = getDb()
  if (!db) return null

  const now = new Date()
  try {
    return await db.transaction(async (tx) => {
      const [owned] = await tx
        .select({ id: briefs.id })
        .from(briefs)
        .where(and(eq(briefs.id, briefId), eq(briefs.ownerId, ownerId)))
        .limit(1)
        .for('update')
      if (!owned) return null

      await tx.delete(clarificationQuestions).where(eq(clarificationQuestions.briefId, briefId))

      if (items.length) {
        await tx.insert(clarificationQuestions).values(
          items.map((item, index) => ({
            id: item.id,
            briefId,
            question: item.question,
            reason: item.reason,
            priority: item.priority,
            relatedGapIds: item.relatedGapIds,
            sortOrder: index,
            createdAt: now,
            updatedAt: now,
          })),
        )
      }

      await tx.update(briefs).set({ updatedAt: now }).where(eq(briefs.id, briefId))
      return items.map((item, index) => ({ ...item, sortOrder: index }))
    })
  } catch (error) {
    if (isUniqueViolation(error)) throw new BriefItemConflictError()
    throw error
  }
}
