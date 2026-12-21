import { buildInitialChecklist, buildInitialQuestions } from '@/lib/brief/builder'
import type {
  AnalysisResult,
  BriefRecord,
  BriefSummary,
  ChecklistItem,
  EditedBrief,
  QuestionItem,
} from '@/lib/types'

const STORAGE_KEY = 'briefready:briefs:v1'

function hasWindow() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
}

function readAll(): Record<string, BriefRecord> {
  if (!hasWindow()) return {}
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, BriefRecord>) : {}
  } catch {
    return {}
  }
}

function writeAll(briefs: Record<string, BriefRecord>) {
  if (!hasWindow()) return
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(briefs))
}

function toSummary(record: BriefRecord): BriefSummary {
  return {
    id: record.id,
    title: record.title,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    counts: {
      confirmed: record.analysis.confirmedRequirements.filter((item) => item.evidence?.verified).length,
      unclear: record.analysis.unclearRequirements.length,
      missing: record.analysis.missingDecisions.length,
      conflicts: record.analysis.conflicts.length,
      questions: record.questions.length,
      checklistTotal: record.checklist.length,
      checklistDone: record.checklist.filter((item) => item.isCompleted).length,
    },
  }
}

export const localStore = {
  list(): BriefSummary[] {
    return Object.values(readAll())
      .map(toSummary)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  },

  get(id: string): BriefRecord | null {
    return readAll()[id] ?? null
  },

  create(input: { originalRequest: string; analysis: AnalysisResult; title?: string }): BriefRecord {
    const all = readAll()
    const now = new Date().toISOString()
    const record: BriefRecord = {
      id: crypto.randomUUID(),
      title: (input.title || input.analysis.projectTitle || 'Untitled client request').slice(0, 160),
      originalRequest: input.originalRequest,
      analysis: { ...input.analysis, originalRequest: input.originalRequest },
      editedBrief: null,
      checklist: buildInitialChecklist(input.analysis),
      questions: buildInitialQuestions(input.analysis),
      createdAt: now,
      updatedAt: now,
    }
    all[record.id] = record
    writeAll(all)
    return record
  },

  update(id: string, patch: { title?: string; editedBrief?: { sections: EditedBrief['sections'] } }) {
    const all = readAll()
    const record = all[id]
    if (!record) return null
    const now = new Date().toISOString()
    const next: BriefRecord = {
      ...record,
      title: patch.title ?? record.title,
      editedBrief: patch.editedBrief
        ? { sections: patch.editedBrief.sections, updatedAt: now }
        : record.editedBrief,
      updatedAt: now,
    }
    all[id] = next
    writeAll(all)
    return { updatedAt: now }
  },

  remove(id: string) {
    const all = readAll()
    if (!all[id]) return false
    delete all[id]
    writeAll(all)
    return true
  },

  saveChecklist(id: string, items: ChecklistItem[]) {
    const all = readAll()
    const record = all[id]
    if (!record) return null
    const now = new Date().toISOString()
    const normalized = items.map((item, index) => ({ ...item, sortOrder: index }))
    all[id] = { ...record, checklist: normalized, updatedAt: now }
    writeAll(all)
    return normalized
  },

  saveQuestions(id: string, items: QuestionItem[]) {
    const all = readAll()
    const record = all[id]
    if (!record) return null
    const now = new Date().toISOString()
    const normalized = items.map((item, index) => ({ ...item, sortOrder: index }))
    all[id] = { ...record, questions: normalized, updatedAt: now }
    writeAll(all)
    return normalized
  },
}
