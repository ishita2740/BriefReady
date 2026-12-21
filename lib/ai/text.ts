export type TextSpan = { text: string; start: number; end: number }

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'so', 'of', 'to', 'in', 'on', 'at', 'for', 'with',
  'without', 'by', 'from', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'do', 'does', 'did',
  'done', 'doing', 'have', 'has', 'had', 'will', 'would', 'should', 'could', 'can', 'may', 'might', 'must',
  'shall', 'i', 'we', 'you', 'they', 'he', 'she', 'it', 'its', 'me', 'us', 'them', 'my', 'our', 'your',
  'their', 'his', 'her', 'this', 'that', 'these', 'those', 'there', 'here', 'what', 'which', 'who', 'whom',
  'whose', 'when', 'where', 'why', 'how', 'not', 'no', 'nor', 'yes', 'any', 'all', 'some', 'more', 'most',
  'very', 'just', 'also', 'too', 'only', 'about', 'into', 'over', 'under', 'than', 'up', 'down', 'out', 'off',
  'again', 'once', 'please', 'tell', 'share', 'describe', 'explain', 'let', 'know', 'need', 'want', 'like',
  'get', 'give', 'make', 'use', 'using', 'used', 'current', 'currently', 'existing', 'already', 'exactly',
  'specifically', 'specific', 'roughly', 'approximately', 'around', 'mind', 'idea', 'thinking', 'think',
  'expect', 'expecting', 'expectation', 'expectations', 'plan', 'planned', 'planning', 'looking', 'available',
  'possible', 'kind', 'sort', 'way', 'thing', 'things', 'anything', 'something', 'clarify', 'confirm', 'detail',
  'details', 'whether', 'else', 'other', 'others', 'same', 'own', 'per', 'each', 'every', 'either', 'neither',
  'much', 'few', 'less', 'least', 'new', 'old', 'good', 'better', 'best', 'real', 'really', 'actually',
  'simply', 'quite', 'rather', 'pretty', 'still', 'yet', 'even', 'ever', 'never', 'always', 'often',
  'sometimes', 'usually', 'now', 'today', 'tomorrow', 'soon', 'later', 'ideal', 'ideally', 'main', 'key',
  'include', 'includes', 'included', 'including', 'able',
])

function stemWord(value: string): string {
  let word = value.toLowerCase()
  if (word.length <= 3) return word
  if (word.endsWith('ies') && word.length > 4) {
    word = `${word.slice(0, -3)}y`
  } else if (/(?:ches|shes|sses|xes|zes)$/.test(word)) {
    word = word.slice(0, -2)
  } else if (word.endsWith('s') && !word.endsWith('ss') && !word.endsWith('us') && !word.endsWith('is')) {
    word = word.slice(0, -1)
  }
  if (word.length > 4 && word.endsWith('ery')) {
    word = word.slice(0, -1)
  }
  if (word.length > 4 && word.endsWith('ing')) {
    word = word.slice(0, -3)
  } else if (word.length > 4 && word.endsWith('ed')) {
    word = word.slice(0, -2)
  }
  if (word.length > 4 && word.endsWith('e')) {
    word = word.slice(0, -1)
  }
  return word
}

/** Significant words of a phrase, lightly stemmed and without question filler. */
export function contentWords(text: string): string[] {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
  const result: string[] = []
  const seen = new Set<string>()
  for (const raw of words) {
    if (STOP_WORDS.has(raw)) continue
    const stemmed = stemWord(raw)
    if (!stemmed || STOP_WORDS.has(stemmed) || seen.has(stemmed)) continue
    seen.add(stemmed)
    result.push(stemmed)
  }
  return result
}

export function overlapCoefficient(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0
  let shared = 0
  for (const token of a) {
    if (b.has(token)) shared += 1
  }
  return shared / Math.min(a.size, b.size)
}

export function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0
  let shared = 0
  for (const token of a) {
    if (b.has(token)) shared += 1
  }
  return shared / (a.size + b.size - shared)
}

export function textsAreSimilar(a: string, b: string, threshold = 0.6): boolean {
  const aTokens = new Set(contentWords(a))
  const bTokens = new Set(contentWords(b))
  if (aTokens.size === 0 || bTokens.size === 0) return false
  return overlapCoefficient(aTokens, bTokens) >= threshold || jaccardSimilarity(aTokens, bTokens) >= threshold
}

type SpanLike = { start: number | null; end: number | null }

export function spansOverlap(a: SpanLike, b: SpanLike): boolean {
  if (a.start === null || a.end === null || b.start === null || b.end === null) return false
  return a.start < b.end && b.start < a.end
}

const ABBREVIATION_END = /\b(?:e\.g|i\.e|etc|vs|mr|mrs|ms|dr|prof|st|no|approx|inc|ltd|co)\.$/i

/** Splits a message into trimmed sentences with offsets into the original string. */
export function splitSentences(source: string): TextSpan[] {
  const spans: TextSpan[] = []
  const push = (from: number, to: number) => {
    let start = from
    let end = to
    while (start < end && /\s/.test(source[start])) start += 1
    while (end > start && /\s/.test(source[end - 1])) end -= 1
    if (end > start) spans.push({ text: source.slice(start, end), start, end })
  }

  let start = 0
  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (char === '\n') {
      push(start, i)
      start = i + 1
      continue
    }
    if (char !== '.' && char !== '!' && char !== '?') continue

    const next = source[i + 1]
    if (char === '.' && next && /[a-z0-9]/i.test(next)) continue
    if (char === '.' && ABBREVIATION_END.test(source.slice(Math.max(start, i - 6), i + 1))) continue

    let end = i + 1
    while (end < source.length && /["')\]\u201d\u2019]/.test(source[end])) end += 1
    push(start, end)
    start = end
    i = end - 1
  }
  push(start, source.length)
  return spans
}

const CLAUSE_BREAK = /[,;:!?]|\s(?:but|however|although|though|yet|whereas|while)\s/gi

/** The clause within a sentence that contains [matchStart, matchEnd). Falls back to the match itself. */
export function clauseAt(source: string, sentence: TextSpan, matchStart: number, matchEnd: number): TextSpan {
  const rawMatch: TextSpan = { text: source.slice(matchStart, matchEnd), start: matchStart, end: matchEnd }
  const relStart = matchStart - sentence.start
  const relEnd = matchEnd - sentence.start
  if (relStart < 0 || relEnd > sentence.text.length) return rawMatch

  const breaks = new Set<number>([0, sentence.text.length])
  const pattern = new RegExp(CLAUSE_BREAK.source, 'gi')
  let match: RegExpExecArray | null
  while ((match = pattern.exec(sentence.text))) {
    const index = match.index
    const shift = /^[,;:!?]/.test(match[0]) ? 1 : 0
    const boundary = index + shift
    if (boundary > 0 && boundary < sentence.text.length) breaks.add(boundary)
  }
  const ordered = [...breaks].sort((a, b) => a - b)

  let from = 0
  let to = sentence.text.length
  for (let i = 0; i < ordered.length - 1; i++) {
    const a = ordered[i]
    const b = ordered[i + 1]
    if (relStart >= a && relEnd <= b) {
      from = a
      to = b
      break
    }
  }

  let start = sentence.start + from
  let end = sentence.start + to
  while (start < end && /\s/.test(source[start])) start += 1
  while (end > start && /\s/.test(source[end - 1])) end -= 1
  if (end <= start || start > matchStart || end < matchEnd) return rawMatch
  return { text: source.slice(start, end), start, end }
}
