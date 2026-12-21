export type EvidenceSpan = { start: number; end: number }

export type EvidenceMatchKind = 'exact' | 'normalized' | 'fuzzy'

export type EvidenceMatch = EvidenceSpan & { kind: EvidenceMatchKind }

type IndexedText = { text: string; index: number[] }

const WORD_CHAR = /[\p{L}\p{N}]/u
const FOLD_MAP: Record<string, string> = {
  '\u2018': "'",
  '\u2019': "'",
  '\u201a': "'",
  '\u201b': "'",
  '\u2032': "'",
  '\u201c': '"',
  '\u201d': '"',
  '\u201e': '"',
  '\u2033': '"',
  '\u2010': '-',
  '\u2011': '-',
  '\u2012': '-',
  '\u2013': '-',
  '\u2014': '-',
  '\u2015': '-',
  '\u2212': '-',
  '\u00a0': ' ',
}

function foldChar(char: string) {
  return FOLD_MAP[char] ?? char
}

/** Lowercases, folds look-alike punctuation and collapses runs of whitespace. */
function buildSpacedIndex(source: string): IndexedText {
  let text = ''
  const index: number[] = []
  let pendingSpace = false

  for (let i = 0; i < source.length; i++) {
    const char = foldChar(source[i]).toLowerCase()
    if (/\s/.test(char)) {
      pendingSpace = text.length > 0
      continue
    }
    if (pendingSpace) {
      text += ' '
      index.push(i)
      pendingSpace = false
    }
    text += char
    index.push(i)
  }

  return { text, index }
}

function buildCompactIndex(source: string): IndexedText {
  let text = ''
  const index: number[] = []

  for (let i = 0; i < source.length; i++) {
    const char = foldChar(source[i]).toLowerCase()
    if (WORD_CHAR.test(char)) {
      text += char
      index.push(i)
    }
  }

  return { text, index }
}

function spanFromIndex(index: number[], matchStart: number, matchLength: number): EvidenceSpan | null {
  if (matchLength <= 0) return null
  const start = index[matchStart]
  const end = index[matchStart + matchLength - 1] + 1
  if (start == null || end == null) return null
  return { start, end }
}

type SourceToken = { word: string; start: number; end: number }

function normalizeWord(value: string) {
  return value.replace(/[^\p{L}\p{N}]+/gu, '')
}

function tokenizeSpaced(spaced: IndexedText): SourceToken[] {
  const tokens: SourceToken[] = []
  let cursor = 0
  const { text, index } = spaced
  while (cursor < text.length) {
    let stop = text.indexOf(' ', cursor)
    if (stop === -1) stop = text.length
    if (stop > cursor) {
      tokens.push({
        word: text.slice(cursor, stop),
        start: index[cursor],
        end: index[stop - 1] + 1,
      })
    }
    cursor = stop + 1
  }
  return tokens
}

/**
 * Tolerates small edits (a dropped filler word, a changed article) while still
 * requiring almost the entire quote to appear verbatim, in order, and within a
 * tight span of the source. Alignment is a word-level LCS so it handles both
 * words missing from the quote and words missing from the source.
 */
function findFuzzySpan(quoteText: string, source: string): EvidenceSpan | null {
  const quoteTokens = quoteText.split(' ').map(normalizeWord).filter(Boolean)
  if (quoteTokens.length < 5) return null

  const sourceTokens = tokenizeSpaced(buildSpacedIndex(source))
    .map((token) => ({ ...token, word: normalizeWord(token.word) }))
    .filter((token) => token.word.length > 0)
  if (sourceTokens.length === 0) return null

  const qLen = quoteTokens.length
  const sLen = sourceTokens.length
  const stride = sLen + 1
  const table = new Uint16Array((qLen + 1) * stride)

  for (let i = 1; i <= qLen; i++) {
    const quoteWord = quoteTokens[i - 1]
    const row = i * stride
    const previousRow = (i - 1) * stride
    for (let j = 1; j <= sLen; j++) {
      table[row + j] =
        quoteWord === sourceTokens[j - 1].word
          ? table[previousRow + j - 1] + 1
          : Math.max(table[previousRow + j], table[row + j - 1])
    }
  }

  const matchedCount = table[qLen * stride + sLen]
  if (matchedCount / qLen < 0.9) return null

  const matchedSource: number[] = []
  let i = qLen
  let j = sLen
  while (i > 0 && j > 0) {
    if (quoteTokens[i - 1] === sourceTokens[j - 1].word) {
      matchedSource.push(j - 1)
      i -= 1
      j -= 1
    } else if (table[(i - 1) * stride + j] >= table[i * stride + j - 1]) {
      i -= 1
    } else {
      j -= 1
    }
  }
  if (matchedCount === 0) return null
  matchedSource.reverse()

  const first = matchedSource[0]
  const last = matchedSource[matchedSource.length - 1]
  const gap = last - first + 1 - matchedSource.length
  const gapLimit = Math.max(2, Math.ceil(qLen * 0.2))
  if (gap > gapLimit) return null

  return { start: sourceTokens[first].start, end: sourceTokens[last].end }
}

/**
 * Locates a model-supplied quotation in the original client request.
 * Exact (whitespace/case folded) first, then punctuation-insensitive, then near-verbatim.
 * The match kind tells callers whether the wording is literal ("exact" / "normalized")
 * or a loose paraphrase ("fuzzy") that should be flagged rather than trusted.
 */
export function findEvidenceMatch(quote: string, source: string): EvidenceMatch | null {
  const trimmed = quote.trim()
  if (!trimmed) return null

  const spacedSource = buildSpacedIndex(source)
  const spacedQuote = buildSpacedIndex(trimmed).text
  if (!spacedQuote) return null

  const spacedHit = spacedSource.text.indexOf(spacedQuote)
  if (spacedHit !== -1) {
    const span = spanFromIndex(spacedSource.index, spacedHit, spacedQuote.length)
    if (span) return { ...span, kind: 'exact' }
  }

  const compactSource = buildCompactIndex(source)
  const compactQuote = buildCompactIndex(trimmed).text
  if (compactQuote.length >= 3) {
    const compactHit = compactSource.text.indexOf(compactQuote)
    if (compactHit !== -1) {
      const span = spanFromIndex(compactSource.index, compactHit, compactQuote.length)
      if (span) return { ...span, kind: 'normalized' }
    }
  }

  const fuzzy = findFuzzySpan(spacedQuote, source)
  return fuzzy ? { ...fuzzy, kind: 'fuzzy' } : null
}

/** Span-only convenience wrapper. */
export function findEvidenceSpan(quote: string, source: string): EvidenceSpan | null {
  const match = findEvidenceMatch(quote, source)
  return match ? { start: match.start, end: match.end } : null
}

/** Collapses redundant whitespace for prompts and comparisons. */
export function normalizeWhitespace(text: string) {
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[^\S\n]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
