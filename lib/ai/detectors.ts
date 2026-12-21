import type { EvidenceSpan } from '@/lib/ai/evidence'
import { clauseAt, spansOverlap, splitSentences, textsAreSimilar, type TextSpan } from '@/lib/ai/text'
import type { Priority } from '@/lib/types'

type VagueRule = {
  id: string
  pattern: string
  priority: Priority
  title: (term: string) => string
  description: (term: string) => string
  clarification: (term: string) => string
  question: (term: string) => string
}

const VAGUE_RULES: VagueRule[] = [
  {
    id: 'design-style',
    pattern:
      '\\b(?:modern|sleek|clean|beautiful|pretty|stunning|gorgeous|attractive|polished|professional(?:\\s+looking)?|high[- ]end|premium|minimalist|eye[- ]catching|visually appealing|nice looking|good looking)\\b',
    priority: 'medium',
    title: (term) => `What "${term}" means for the design`,
    description: (term) =>
      `The client uses "${term}" to describe the look, which is subjective and could be delivered very differently.`,
    clarification: (term) =>
      `Ask for reference examples and what "${term}" means concretely: layout, colours, typography and tone.`,
    question: (term) =>
      `When you say "${term}", could you share a couple of websites or styles you like and what you like about them?`,
  },
  {
    id: 'usability',
    pattern:
      '\\b(?:user[- ]friendly|easy to use|intuitive|simple to use|easy to navigate|seamless|smooth|straightforward)\\b',
    priority: 'medium',
    title: (term) => `What "${term}" means for usability`,
    description: (term) => `"${term}" describes a feeling rather than a testable usability requirement.`,
    clarification: (term) => `Ask which tasks must feel ${term} and for which users.`,
    question: (term) => `Which tasks should feel "${term}", and for which users?`,
  },
  {
    id: 'performance',
    pattern:
      '\\b(?:fast|quick|quickly|fast[- ]loading|loads? fast|high[- ]performance|blazing(?:ly)? fast|lightning[- ]fast|snappy|instant|instantly|low latency|speedy|speed|performance)\\b',
    priority: 'medium',
    title: (term) => `"${term}" has no measurable performance target`,
    description: (term) => `The client asks for "${term}" without a number, so it cannot be tested or accepted.`,
    clarification: () => 'Agree on measurable targets such as page load time, response time or number of concurrent users.',
    question: () =>
      'What performance target should we aim for — for example, how quickly should pages load or requests respond?',
  },
  {
    id: 'security',
    pattern: '\\b(?:secure|securely|really secure|very secure|highly secure|security|protected|hacker[- ]proof|bulletproof)\\b',
    priority: 'high',
    title: (term) => `Security expectations are not defined ("${term}")`,
    description: (term) =>
      `The client asks for something to be "${term}" without saying what data is sensitive or which standard applies.`,
    clarification: () =>
      'Ask what data is handled, who must access it and whether a compliance standard (such as GDPR or HIPAA) applies.',
    question: () =>
      'What data needs protecting, and are there any security or compliance standards (such as GDPR or HIPAA) we must meet?',
  },
  {
    id: 'scalability',
    pattern:
      '\\b(?:scalable|robust|reliable|stable|rock[- ]solid|high(?:ly)? available|high[- ]availability|enterprise[- ]grade|production[- ]ready|bug[- ]free|future[- ]proof)\\b',
    priority: 'medium',
    title: (term) => `"${term}" is a quality goal without a measurable standard`,
    description: (term) =>
      `The request uses "${term}" without defining the load, uptime or reliability it must meet.`,
    clarification: () => 'Agree on expected traffic, uptime or load figures.',
    question: () => 'What load or uptime does it need to handle now and over the next couple of years?',
  },
  {
    id: 'seo',
    pattern:
      '\\b(?:seo|seo[- ]friendly|good seo|rank(?:ing)? (?:well )?on google|first page of google|show up on google|search engine optimi[sz]ation)\\b',
    priority: 'medium',
    title: (term) => `"${term}" expectations are not defined`,
    description: (term) =>
      `The client mentions "${term}" without the search terms, pages or locations that matter.`,
    clarification: () => 'Ask which search terms and pages matter and where the audience is.',
    question: () => 'Which search terms should this rank for, and in which locations?',
  },
  {
    id: 'timeline-vague',
    pattern:
      '\\b(?:asap|as soon as possible|soon|shortly|right away|urgent(?:ly)?|timely|in the near future|before long|as quickly as possible)\\b',
    priority: 'high',
    title: (term) => `"${term}" is not a specific deadline`,
    description: (term) => `The timing is described only as "${term}", so it cannot be planned or tested.`,
    clarification: () => 'Ask for a concrete launch or delivery date.',
    question: () => 'What is the latest date this needs to be ready by?',
  },
  {
    id: 'budget-vague',
    pattern:
      '\\b(?:cheap|cheaply|affordable|low[- ]cost|low[- ]budget|reasonable price|reasonable budget|within (?:our|my) budget|good price|best price|not too expensive|tight budget|budget[- ]friendly|economical)\\b',
    priority: 'high',
    title: (term) => `"${term}" does not define a budget`,
    description: (term) =>
      `The budget is described only as "${term}", which cannot be matched to a scope.`,
    clarification: () => 'Ask for a budget range so the scope can be matched to it.',
    question: () => 'Do you have a budget range in mind for this project?',
  },
  {
    id: 'undecided',
    pattern:
      "\\b(?:not sure|unsure|undecided|haven't decided|have not decided|still deciding|to be (?:decided|confirmed|determined)|tbd|not decided|no idea|we'll see|see how it goes)\\b",
    priority: 'high',
    title: (term) => `Decision not yet made ("${term}")`,
    description: (term) => `The client says "${term}", so this point cannot be settled yet.`,
    clarification: () => 'Confirm the decision, or agree how and by when it will be made.',
    question: () => 'What do you still need to decide here, and by when do you expect to decide?',
  },
  {
    id: 'scope-open',
    pattern:
      '\\b(?:etc(?:etera)?|and so on|things like that|stuff like that|or something|whatever(?: is needed)?|all the usual|everything we need|and the rest|plus extras)\\b',
    priority: 'medium',
    title: (term) => `Open-ended scope wording ("${term}")`,
    description: (term) => `"${term}" leaves the list open, so the full scope is not defined.`,
    clarification: () => 'Ask for the complete list of pages, features or items so the scope can be fixed.',
    question: () => 'What is the full list of pages, features or items you need included?',
  },
  {
    id: 'scope-quantity',
    pattern:
      '\\b(?:some kind of|some sort of|some new|lots of|loads of|plenty of|several|various|a few|a number of|a bunch of)\\b',
    priority: 'medium',
    title: (term) => `Scope quantity is vague ("${term}")`,
    description: (term) => `"${term}" does not say how many items are included.`,
    clarification: () => 'Pin down the exact number of items included.',
    question: (term) => `Exactly how many should be included? (The request says "${term}".)`,
  },
]

const HEDGE_RULES: Array<{
  kind: 'hedged' | 'conditional'
  id: string
  source: string
  title: (term: string) => string
  description: (term: string) => string
  clarification: string
  question: string
}> = [
  {
    kind: 'hedged',
    id: 'hedged',
    source:
      "\\b(?:would be nice|would be great|would be lovely|would be ideal|nice to have|good to have|if possible|if we can|if there(?:'s| is) time|maybe|perhaps|possibly|probably|might|ideally|optionally|optional|we(?:'d| would) consider|open to|flexible|kind of|sort of|not a priority|low priority|not urgent|no rush)\\b",
    title: (term) => `Tentative wording — not a firm requirement ("${term}")`,
    description: (term) => `The client said "${term}", so this may be optional rather than part of the confirmed scope.`,
    clarification: 'Confirm whether this is required for launch or optional.',
    question: 'Should this be included in the first release, or is it optional?',
  },
  {
    kind: 'conditional',
    id: 'conditional',
    source:
      '\\b(?:if we get funding|if funding allows|if it works out|if all goes well|phase (?:2|two|3|three)|in the future|later on|eventually|someday|next year|down the line|at some point)\\b',
    title: (term) => `Future or conditional request ("${term}")`,
    description: (term) => `The client tied this to a future or conditional event ("${term}"), so it is not in scope yet.`,
    clarification: 'Confirm whether this belongs in the first release or a later phase.',
    question: 'Is this part of the first release, or should it wait for a later phase?',
  },
]

function findAllMatches(pattern: string, text: string, flags: string): RegExpExecArray[] {
  const regex = new RegExp(pattern, flags.includes('g') ? flags : `${flags}g`)
  const matches: RegExpExecArray[] = []
  let match: RegExpExecArray | null
  while ((match = regex.exec(text))) {
    if (match.index === regex.lastIndex) regex.lastIndex += 1
    matches.push(match)
  }
  return matches
}

function firstMatch(pattern: string, text: string): string | null {
  const regex = new RegExp(pattern, 'i')
  const match = regex.exec(text)
  return match ? match[0] : null
}

function expandToClause(source: string, sentence: TextSpan, start: number, end: number): TextSpan {
  return clauseAt(source, sentence, start, end)
}

export type CommitmentAssessment = {
  kind: 'hedged' | 'conditional' | 'question'
  phrase: string
  title: string
  description: string
  clarification: string
  question: string
  priority: Priority
}

function isUnclearQuestion(text: string): boolean {
  if (!text.endsWith('?')) return false
  // A polite request to the developer ("Can you build...?") is still a stated request.
  if (
    /^(?:(?:can|could|would|will)\s+you|is it possible to|any chance you|would you be able to|do you think you (?:can|could))\b/i.test(
      text,
    )
  ) {
    return false
  }
  return true
}

/** Spots tentative, conditional or question-form wording that must not count as a confirmed requirement. */
export function assessCommitment(quote: string): CommitmentAssessment | null {
  const trimmed = quote.trim()
  if (!trimmed) return null

  for (const rule of HEDGE_RULES) {
    const term = firstMatch(rule.source, trimmed)
    if (!term) continue
    return {
      kind: rule.kind,
      phrase: term,
      title: rule.title(term),
      description: rule.description(term),
      clarification: rule.clarification,
      question: rule.question,
      priority: 'medium',
    }
  }

  if (isUnclearQuestion(trimmed)) {
    return {
      kind: 'question',
      phrase: 'question',
      title: 'Open question, not a stated requirement',
      description: 'The client phrased this as a question rather than a stated requirement.',
      clarification: 'Confirm what the client actually wants included.',
      question: 'Could you confirm what you would like included here?',
      priority: 'medium',
    }
  }

  return null
}

export type VagueMatch = { rule: VagueRule; term: string }

/** First vague phrasing found in a short piece of text (used when judging a requirement title). */
export function findVagueMatch(text: string): VagueMatch | null {
  for (const rule of VAGUE_RULES) {
    const term = firstMatch(rule.pattern, text)
    if (term) return { rule, term }
  }
  return null
}

export type UnclearSignal = {
  title: string
  description: string
  suggestedClarification: string
  question: string
  priority: Priority
  span: EvidenceSpan
  tag: string
  term: string
}

/** Detects vague, hedged or undecided statements the model may have missed. */
export function detectUnclearSignals(source: string): UnclearSignal[] {
  const sentences = splitSentences(source)
  const signals: UnclearSignal[] = []
  const seen = new Set<string>()

  for (const sentence of sentences) {
    for (const rule of VAGUE_RULES) {
      const matches = findAllMatches(rule.pattern, sentence.text, 'gi')
      if (!matches.length) continue
      const key = `${sentence.start}:${rule.id}`
      if (seen.has(key)) continue
      seen.add(key)
      const match = matches[0]
      const term = match[0]
      const span = expandToClause(source, sentence, sentence.start + match.index, sentence.start + match.index + term.length)
      signals.push({
        tag: rule.id,
        term,
        title: rule.title(term),
        description: rule.description(term),
        suggestedClarification: rule.clarification(term),
        question: rule.question(term),
        priority: rule.priority,
        span: { start: span.start, end: span.end },
      })
    }
  }

  for (const sentence of sentences) {
    for (const rule of HEDGE_RULES) {
      const matches = findAllMatches(rule.source, sentence.text, 'gi')
      if (!matches.length) continue
      const key = `${sentence.start}:${rule.id}`
      if (seen.has(key)) continue
      seen.add(key)
      const match = matches[0]
      const term = match[0]
      const span = expandToClause(source, sentence, sentence.start + match.index, sentence.start + match.index + term.length)
      signals.push({
        tag: rule.id,
        term,
        title: rule.title(term),
        description: rule.description(term),
        suggestedClarification: rule.clarification,
        question: rule.question,
        priority: 'medium',
        span: { start: span.start, end: span.end },
      })
    }
  }

  return signals
}

/**
 * True when an existing finding already names this vague/hedged concept in its
 * title or description, so a detected signal would only repeat it.
 */
export function isUnclearSignalCovered(
  signal: UnclearSignal,
  existing: Array<{ title: string; description?: string }>,
): boolean {
  const pattern =
    VAGUE_RULES.find((rule) => rule.id === signal.tag)?.pattern ??
    HEDGE_RULES.find((rule) => rule.id === signal.tag)?.source
  if (!pattern) return false
  const regex = new RegExp(pattern, 'i')
  const term = signal.term.toLowerCase()
  return existing.some((item) => item.title.toLowerCase().includes(term) || regex.test(item.title))
    || existing.some((item) => (item.description ? regex.test(item.description) : false))
}

type MissingDecisionRule = {
  id: string
  keywords: string[]
  title: string
  description: string
  whyItMatters: string
  priority: Priority
  question: string
  appliesWhen?: RegExp
  mentionedWhen: RegExp
  topicPattern: RegExp
}

const SOFTWARE_REQUEST =
  /\b(?:apps?|applications?|websites?|web sites?|sites?|web apps?|webapps?|platforms?|portals?|dashboards?|systems?|software|tools?|stores?|shops?|storefronts?|marketplaces?|mvps?|products?|services?|apis?|booking|chat|games?|saas)\b/i

const MISSING_DECISION_RULES: MissingDecisionRule[] = [
  {
    id: 'budget',
    keywords: ['budget', 'cost', 'price', 'pricing', 'spend', 'funding', 'afford'],
    title: 'Budget range',
    description: 'The client has not said how much they can spend or whether a budget is set.',
    whyItMatters:
      'Without a budget range, scope and technology choices are guesses and the proposal may be priced for the wrong tier.',
    priority: 'high',
    question: 'What budget range do you have in mind for this project?',
    mentionedWhen:
      /\b(?:budget\w*|cost\w*|pric\w*|afford\w*|spend\w*|funding|invoice\w*|quote\w*|per month|one[- ]off|£|\$|€|usd|gbp|eur)\b/i,
    topicPattern: /\b(?:budget\w*|cost\w*|pric\w*|spend\w*|funding|afford\w*|quote\w*|invoice\w*|fee\w*)\b/i,
  },
  {
    id: 'deadline',
    keywords: ['deadline', 'timeline', 'launch', 'deliver', 'date', 'schedule', 'due', 'timescale', 'ready', 'finish', 'complete'],
    title: 'Target deadline',
    description: 'No launch or delivery date has been mentioned.',
    whyItMatters:
      'A deadline decides phasing, team size and what can realistically be included in the first release.',
    priority: 'high',
    question: 'When does this need to be launched or delivered?',
    mentionedWhen:
      /\b(?:deadline\w*|due date\w*|go[- ]?live|timeline\w*|timescale\w*|time frame|timeframe|schedul\w*|by (?:the )?(?:end|start) of|by (?:january|february|march|april|may|june|july|august|september|october|november|december|next month|next week|next year|spring|summer|autumn|fall|winter|monday|tuesday|wednesday|thursday|friday|saturday|sunday|christmas|easter|q[1-4])|launch\w*\s+(?:date|by|on|in|next|before)|within \d+ (?:day|week|month|year)s?|\b\d+\s*(?:day|week|month)s?\b|\bq[1-4]\b|asap|as soon as possible|urgent\w*)\b/i,
    topicPattern: /\b(?:deadline\w*|timeline\w*|timescale\w*|timeframe\w*|launch\w*|deliver\w* date|schedul\w*|due date\w*|by (?:june|july|may|next month))\b/i,
  },
  {
    id: 'platform',
    keywords: ['platform', 'device', 'mobile', 'desktop', 'ios', 'android', 'browser', 'responsive', 'web'],
    title: 'Target platforms and devices',
    description: 'The target platforms (such as iOS, Android, or desktop) have not been specified.',
    whyItMatters:
      'Native mobile apps, desktop apps, and web portals require different architectures, testing, and budgets.',
    priority: 'high',
    question: 'Which platforms should this support (for example iOS, Android, or web)?',
    // Standard desktop/mobile responsiveness is expected for a website; only flag for apps/portals/software.
    appliesWhen: /\b(?:mobile app|app store|play store|ios|android|desktop app|saas|portal|native app|mobile application)\b/i,
    mentionedWhen:
      /\b(?:ios|iphone|ipads?|android|desktop|windows|macos|mac|linux|app stores?|play stores?|native|web[- ]?based|pwa|browser)\b/i,
    topicPattern: /\b(?:platform\w*|device\w*|ios|android|native|mobile app)\b/i,
  },
  {
    id: 'authentication',
    keywords: ['login', 'log in', 'signin', 'sign in', 'signup', 'sign up', 'account', 'password', 'authentication', 'role', 'permission', 'access'],
    title: 'User accounts and access control',
    description:
      'Features suggest users will have accounts, but who can sign in and what they can access has not been defined.',
    whyItMatters:
      'Login method, roles and permissions change the data model, security work and build time.',
    priority: 'high',
    question: 'How should users sign in, and what should different types of users be able to see or do?',
    appliesWhen:
      /\b(?:dashboard|admin(?: panel| area)?|portal|members?|membership|user accounts?|account|profile|log ?in|sign ?in|sign ?up|register|users? (?:can )?(?:save|upload|post|create|manage)|customer accounts?|staff (?:log|sign|access))\b/i,
    mentionedWhen:
      /\b(?:log ?in|sign ?in|sign ?up|register|password|magic link|oauth|google (?:log|sign)|facebook (?:log|sign)|apple (?:log|sign)|sso|single sign[- ]on|2fa|two[- ]factor|roles?|permissions?|access levels?|admin access)\b/i,
    topicPattern: /\b(?:login\w*|log in|sign in|sign up|account\w*|authentication|auth|password\w*|sso|permission\w*|role\w*|access control)\b/i,
  },
  {
    id: 'payments',
    keywords: ['payment', 'checkout', 'stripe', 'paypal', 'card', 'billing', 'subscription', 'invoice', 'provider'],
    title: 'Payment methods and provider',
    description:
      'The request involves money or orders, but how payments will be taken has not been specified.',
    whyItMatters:
      'The payment provider, currencies, taxes and refund rules affect the checkout build and ongoing fees.',
    priority: 'high',
    question:
      'How should customers pay (for example card, PayPal or bank transfer), and do you already have a payment provider?',
    appliesWhen:
      /\b(?:pay(?:ment|ments|ing)?|checkout\w*|carts?|baskets?|orders?|subscriptions?|billing|invoice\w*|donat(?:e|ion)s?|deposits?|e[- ]?commerce|ecommerce|stores?|shops?|storefronts?|sell(?:s|ing)?|products?|pric(?:e|ing)|accept (?:payments|cards)|take (?:payments|orders))\b/i,
    mentionedWhen:
      /\b(?:stripe|paypal|square|klarna|braintree|adyen|shopify payments|payment (?:provider|gateway|processor|method)s?|pay by (?:card|bank|transfer|paypal|phone)|credit cards?|debit cards?|card payment|apple pay|google pay|direct debit|bank transfer|cash|cash on delivery|subscriptions?|recurring|invoices?)\b/i,
    topicPattern: /\b(?:payment\w*|checkout\w*|stripe|paypal|pay by|credit card\w*|debit card\w*|billing|subscription\w*|invoice\w*|merchant\w*)\b/i,
  },
  {
    id: 'approver',
    keywords: ['approve', 'approval', 'approves', 'signoff', 'sign-off', 'sign off', 'signs off', 'stakeholder', 'feedback', 'reviewer', 'review', 'decision', 'contact'],
    title: 'Decision-maker and sign-off',
    description:
      'It is not clear who on the client side approves the work or how feedback will be handled.',
    whyItMatters:
      'Projects stall when feedback comes from several people or the person approving is not the one briefing you.',
    priority: 'medium',
    question: 'Who will review and sign off the work, and how should feedback be collected?',
    mentionedWhen:
      /\b(?:approv\w*|sign[- ]?off|decision[- ]?maker\w*|final say|stakeholders?|board|committee|manag(?:er|ement)|director|feedback|review process|point of contact)\b/i,
    topicPattern: /\b(?:approv\w*|sign[- ]?off\w*|stakeholder\w*|decision[- ]?maker\w*|feedback|point of contact|final say|reviewer\w*)\b/i,
  },
  {
    id: 'success-criteria',
    keywords: ['success', 'kpi', 'metric', 'measure', 'conversion', 'goal', 'objective', 'outcome', 'roi'],
    title: 'Success criteria',
    description:
      'The client has not defined what a successful outcome looks like or how it will be measured.',
    whyItMatters:
      'Without agreed success criteria, acceptance is subjective and scope creep is hard to push back on.',
    priority: 'medium',
    question: 'What does success look like for this project, and how will you measure it?',
    mentionedWhen:
      /\b(?:success|successful|acceptance criteria|kpis?|metrics?|measure|conversion|sales|leads|sign[- ]?ups|traffic|rankings?|objective|outcome|goal is|aim is|we want to (?:increase|grow|double|improve))\b/i,
    topicPattern: /\b(?:success\w*|acceptance|kpi\w*|metric\w*|measur\w*|roi|conversion goal|objective\w*|outcome\w*)\b/i,
  },
  {
    id: 'content-ownership',
    keywords: ['content', 'copy', 'text', 'image', 'photo', 'logo', 'asset', 'branding', 'graphic'],
    title: 'Content and assets ownership',
    description:
      'The request does not say who will provide the text, images, logo and other content.',
    whyItMatters:
      'Missing copy and brand assets are one of the most common causes of launch delays.',
    priority: 'medium',
    question: 'Who will provide the text, images, logo and other content, and in what format?',
    appliesWhen: SOFTWARE_REQUEST,
    mentionedWhen:
      /\b(?:content|copy|copywriting|write (?:the|our|it|all)|text|images?|photos?|pictures|videos?|logo|logos|brand assets?|branding|graphics|icons|wording|product descriptions?|catalogue|catalog)\b/i,
    topicPattern: /\b(?:content\w*|copy|copywrit\w*|images?|photos?|logo\w*|brand assets?|product descriptions?|text)\b/i,
  },
  {
    id: 'hosting',
    keywords: ['hosting', 'host', 'server', 'domain', 'deploy', 'cloud', 'dns', 'infrastructure'],
    title: 'Hosting, domain and deployment',
    description:
      'Where the application will be hosted or who manages the domain has not been specified.',
    whyItMatters:
      'Hosting and domain access affect deployment setup and handover.',
    priority: 'low',
    question: 'Do you already have a domain or hosting provider you would like us to deploy to?',
    appliesWhen: /\b(?:saas|portal|backend|database|aws|azure|cloud|server|domain|deploy|hosting)\b/i,
    mentionedWhen:
      /\b(?:host(?:ing|ed)?|server|domain|deploy(?:ment)?|vercel|netlify|aws|azure|google cloud|digitalocean|cloudflare|namecheap|dns|ssl|firebase|heroku|vps)\b/i,
    topicPattern: /\b(?:hosting|hosted|host|servers?|domains?|deploy\w*|dns|cloud|infrastructure)\b/i,
  },
  {
    id: 'integrations',
    keywords: ['integration', 'integrate', 'api', 'crm', 'erp', 'connect', 'calendar', 'accounting', 'email marketing', 'sync', 'webhook'],
    title: 'Third-party integrations',
    description:
      'The request implies external tools or workflows, but specific integrations have not been named.',
    whyItMatters:
      'Integrations with CRMs, email tools, calendars or payment systems add scope and depend on third-party access.',
    priority: 'medium',
    question:
      'Are there existing tools or services (such as a CRM, calendar or email tool) this needs to connect to?',
    appliesWhen: /\b(?:crm|erp|sync|webhook|api|workflow|booking|e[- ]?commerce|store|saas|portal|automation)\b/i,
    mentionedWhen:
      /\b(?:integrat(?:e|ion|ions|ing)|api|apis|crm|erp|stripe|paypal|square|shopify|woocommerce|mailchimp|klaviyo|hubspot|salesforce|quickbooks|xero|zapier|google calendar|outlook|slack|whatsapp|instagram|facebook|tiktok|youtube|analytics|accounting|booking system|email marketing|newsletter|sms)\b/i,
    topicPattern: /\b(?:integrat\w*|third[- ]party|api\w*|crm|erp|email marketing|calendar\w*|webhook\w*|external service\w*)\b/i,
  },
  {
    id: 'migration',
    keywords: ['migrate', 'migration', 'import', 'export', 'transfer', 'move', 'existing', 'old', 'redirect', 'csv'],
    title: 'Migration of existing content or data',
    description:
      'The client refers to preserving or transferring existing data or content, without specifying what needs to be moved.',
    whyItMatters:
      'Migrating existing records, accounts or URLs increases effort and requires access to the old system.',
    priority: 'medium',
    question: 'What existing content or data needs to be preserved or transferred from your current setup?',
    appliesWhen: /\b(?:existing (?:data|content|database|users|accounts|records|products|posts)|old (?:data|database|system)|legacy|move from|switch(?:ing)? from|transfer|preserve)\b/i,
    mentionedWhen:
      /\b(?:migrat(?:e|ion|ing)|import|export|csv|spreadsheet|copy (?:over|across)|transfer|move (?:the|our|all)|re[- ]?enter|manual entry|redirects?|urls? preserved)\b/i,
    topicPattern: /\b(?:migrat\w*|import\w*|move (?:content|data)|existing (?:content|data|site)|transfer\w*|redirect\w*)\b/i,
  },
  {
    id: 'privacy',
    keywords: ['privacy', 'gdpr', 'compliance', 'hipaa', 'consent', 'cookie', 'security', 'secure', 'encrypt', 'protect'],
    title: 'Privacy and data protection',
    description:
      'The product collects sensitive or regulated user data, but privacy or compliance requirements have not been mentioned.',
    whyItMatters:
      'Handling sensitive user data or regulated records requires specific consent, encryption and storage rules.',
    priority: 'medium',
    question:
      'Are there any specific privacy or compliance rules (such as GDPR or HIPAA) we must follow for the user data collected?',
    appliesWhen:
      /\b(?:personal data|user data|customer data|users? (?:upload|submit|enter|provide)|sign ?up|account\w*|payments?|medical|health|patients?|students?|schools?|children|child|book(?:ing|ed)?|customer details|address|phone)\b/i,
    mentionedWhen:
      /\b(?:gdpr|privacy|privacy policy|hipaa|compliance|compliant|consent|cookies? (?:consent|policy)|data protection|terms (?:and conditions|of service)|encrypt(?:ion|ed)?|anonymi[sz]e|retention|data processing)\b/i,
    topicPattern: /\b(?:privacy|gdpr|compliance|compliant|hipaa|consent\w*|cookie\w*|data protection|encrypt\w*)\b/i,
  },
]

export type MissingDecisionSignal = {
  ruleId: string
  keywords: string[]
  title: string
  description: string
  whyItMatters: string
  priority: Priority
  question: string
}

function isCovered(rule: MissingDecisionRule, finding: { title: string; description?: string }) {
  if (rule.topicPattern.test(finding.title)) return true
  return Boolean(finding.description && rule.topicPattern.test(finding.description))
}

/** Fills decision areas the client never touched, without duplicating existing findings. */
export function detectMissingDecisions(
  source: string,
  existing: Array<{ title: string; description?: string }>,
  limit: number,
): MissingDecisionSignal[] {
  const results: MissingDecisionSignal[] = []
  if (limit <= 0) return results

  for (const rule of MISSING_DECISION_RULES) {
    if (results.length >= limit) break
    if (rule.appliesWhen && !rule.appliesWhen.test(source)) continue
    if (rule.mentionedWhen.test(source)) continue
    if (existing.some((finding) => isCovered(rule, finding))) continue
    if (results.some((finding) => isCovered(rule, finding))) continue
    results.push({
      ruleId: rule.id,
      keywords: rule.keywords,
      title: rule.title,
      description: rule.description,
      whyItMatters: rule.whyItMatters,
      priority: rule.priority,
      question: rule.question,
    })
  }
  return results
}

type ConflictRule = {
  id: string
  title: string
  description: string
  resolutionQuestion: string
  left: RegExp
  right: RegExp
}

const CONFLICT_RULES: ConflictRule[] = [
  {
    id: 'no-backend-vs-accounts',
    title: 'No backend, but users need accounts or saved data',
    description:
      'The client rules out a backend or database while also describing accounts, logins or stored data, which require one.',
    resolutionQuestion:
      'Should the product store user accounts and saved data, or should it work without a backend?',
    left: /\b(?:no|without)\s+(?:a\s+|an\s+|any\s+)?(?:back[- ]?end|database|server|user accounts?|accounts?)\b|\b(?:don'?t|do not|won'?t|will not)\s+(?:need|want|require)\s+(?:a\s+|an\s+|any\s+)?(?:back[- ]?end|database|server|user accounts?|accounts?)\b/gi,
    right: /\b(?:user accounts?|customer accounts?|member accounts?|user profiles?|dashboard|(?:users?|customers?|members?|clients?|teachers?|staff|people)\s+(?:(?:can|will|should|must|need to|want to|would like to|be able to)\s+){0,3}(?:log ?in|sign ?in|sign ?up|register|save|upload|have (?:an? )?account|access (?:their|a))|(?:log ?in|sign ?in|sign ?up|register)\s+(?:to|and)\b)\b/gi,
  },
  {
    id: 'no-admin-vs-editing',
    title: 'No admin or CMS, but the client wants to edit content',
    description:
      'The client says no admin or content management is needed, yet also wants to update or add content themselves.',
    resolutionQuestion:
      'Should the client be able to edit or update content themselves, or will every change go through the developer?',
    left: /\b(?:no cms|without (?:a )?cms|no admin(?: panel| area)?|without (?:an? )?admin(?: panel| area)?|no content management|don'?t need to (?:edit|update|change) (?:it|content|the content|anything)|won'?t need to (?:edit|update)|doesn'?t need to be edited)\b/gi,
    right: /\b(?:update (?:the )?(?:content|text|pages?|products?|prices?|it) (?:myself|ourselves|themselves|yourself)|edit (?:the )?(?:content|text|pages?|products?|prices?|it)(?:\s+(?:myself|ourselves|themselves))?|add (?:new )?(?:pages?|posts?|products?|blog posts?)|manage (?:the )?(?:content|orders|products|listings) (?:myself|ourselves|themselves)|(?:i|we)\s+(?:want|need|'d like|would like|will)\s+to\s+(?:edit|update|add|manage|change)\b)\b/gi,
  },
  {
    id: 'simple-site-vs-app',
    title: 'Simple one-page site, but app features are also requested',
    description:
      'The client asks for a simple single-page site while also describing features that need an application behind them.',
    resolutionQuestion:
      'Is this a single simple page, or does it need application features such as a login, dashboard or checkout?',
    left: /\b(?:single[- ]page|one[- ]page|just a (?:simple )?landing page|only a landing page|simple (?:brochure )?(?:website|site)|brochure site|just an? (?:simple )?(?:website|site))\b/gi,
    right: /\b(?:dashboard|admin panel|user accounts?|log ?in page|sign ?in|e[- ]?commerce|checkout|shopping cart|booking system|database|portal|member area|customer portal|user profiles?)\b/gi,
  },
  {
    id: 'no-payments-vs-selling',
    title: 'No online payments, but selling or checkout is described',
    description:
      'The client rules out online payments while also asking to sell products or take orders online.',
    resolutionQuestion:
      'Should customers be able to pay online, or will orders and payments happen another way?',
    left: /\b(?:no (?:online )?payments?|without (?:online )?payments?|can'?t (?:take|accept|process) (?:online )?payments?|don'?t need (?:online )?payments?|do not need (?:online )?payments?|no checkout|no e[- ]?commerce)\b/gi,
    right: /\b(?:sell(?:ing)?(?:\s+(?:products?|items|online|them))?|checkout|shopping cart|add to (?:cart|basket)|take (?:orders|payments)|process (?:orders|payments)|accept (?:payments|cards)|subscriptions?|buy (?:products?|online)|online store|e[- ]?commerce)\b/gi,
  },
  {
    id: 'no-design-vs-design-quality',
    title: 'No design work wanted, but a polished visual style is requested',
    description:
      'The client says design does not matter while also asking for a high-quality visual result.',
    resolutionQuestion:
      'How much design work should be included — should it look polished, or is a basic functional layout enough?',
    left: /\b(?:no (?:design|styling|branding)|doesn'?t (?:need|have) to look (?:good|nice|pretty)|does not (?:need|have) to look (?:good|nice|pretty)|don'?t care (?:about|how) (?:the )?(?:design|looks?)|(?:the\s+)?design\s+(?:doesn'?t|does not)\s+matter|design\s+(?:isn'?t|is not)\s+important|looks?\s+(?:don'?t|do not)\s+matter)\b/gi,
    right: /\b(?:modern|beautiful|stunning|sleek|gorgeous|polished|professional design|award[- ]winning|high[- ]end|premium look|world[- ]class design)\b/gi,
  },
]

export type ConflictSignal = {
  ruleId: string
  title: string
  description: string
  resolutionQuestion: string
  leftSpan: EvidenceSpan
  rightSpan: EvidenceSpan
}

type RawMatch = { index: number; length: number }

function findMatches(regex: RegExp, source: string): RawMatch[] {
  const matches: RawMatch[] = []
  const pattern = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : `${regex.flags}g`)
  let match: RegExpExecArray | null
  while ((match = pattern.exec(source))) {
    if (match.index === pattern.lastIndex) pattern.lastIndex += 1
    matches.push({ index: match.index, length: match[0].length })
  }
  return matches
}

function buildQuotePair(
  source: string,
  sentences: TextSpan[],
  left: RawMatch,
  right: RawMatch,
): { leftSpan: TextSpan; rightSpan: TextSpan } | null {
  if (left.index === right.index) return null
  const leftEnd = left.index + left.length
  const rightEnd = right.index + right.length
  const leftSentence = sentences.find((s) => left.index >= s.start && left.index < s.end) ?? null
  const rightSentence = sentences.find((s) => right.index >= s.start && right.index < s.end) ?? null

  let leftSpan: TextSpan
  let rightSpan: TextSpan

  if (leftSentence && rightSentence && leftSentence.start !== rightSentence.start) {
    leftSpan = leftSentence
    rightSpan = rightSentence
  } else {
    const sentence = leftSentence ?? rightSentence
    leftSpan = sentence
      ? clauseAt(source, sentence, left.index, leftEnd)
      : { text: source.slice(left.index, leftEnd), start: left.index, end: leftEnd }
    rightSpan = sentence
      ? clauseAt(source, sentence, right.index, rightEnd)
      : { text: source.slice(right.index, rightEnd), start: right.index, end: rightEnd }
    if (spansOverlap(leftSpan, rightSpan)) {
      leftSpan = { text: source.slice(left.index, leftEnd), start: left.index, end: leftEnd }
      rightSpan = { text: source.slice(right.index, rightEnd), start: right.index, end: rightEnd }
      if (spansOverlap(leftSpan, rightSpan)) return null
    }
  }

  if (leftSpan.text.trim().length < 3 || rightSpan.text.trim().length < 3) return null
  return { leftSpan, rightSpan }
}

/** Finds contradictions between two quoted statements in the request. */
export function detectConflicts(
  source: string,
  existing: Array<{
    title: string
    description?: string
    quotes: Array<{ start: number | null; end: number | null }>
  }>,
): ConflictSignal[] {
  const sentences = splitSentences(source)
  const results: ConflictSignal[] = []

  for (const rule of CONFLICT_RULES) {
    const lefts = findMatches(rule.left, source)
    const rights = findMatches(rule.right, source)
    if (!lefts.length || !rights.length) continue

    let built: ConflictSignal | null = null
    for (const left of lefts) {
      for (const right of rights) {
        const pair = buildQuotePair(source, sentences, left, right)
        if (!pair) continue
        built = {
          ruleId: rule.id,
          title: rule.title,
          description: rule.description,
          resolutionQuestion: rule.resolutionQuestion,
          leftSpan: { start: pair.leftSpan.start, end: pair.leftSpan.end },
          rightSpan: { start: pair.rightSpan.start, end: pair.rightSpan.end },
        }
        break
      }
      if (built) break
    }
    if (!built) continue

    const duplicate = existing.some(
      (item) =>
        item.quotes.some((quote) => spansOverlap(quote, built!.leftSpan) || spansOverlap(quote, built!.rightSpan)) ||
        textsAreSimilar(`${item.title} ${item.description ?? ''}`, `${built!.title} ${built!.description}`, 0.5),
    )
    if (duplicate) continue
    if (
      results.some((item) =>
        textsAreSimilar(`${item.title} ${item.description}`, `${built!.title} ${built!.description}`, 0.5),
      )
    ) {
      continue
    }
    results.push(built)
  }

  return results
}
