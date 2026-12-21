import { PRIORITY_LABELS, type Priority, type QuestionItem } from '@/lib/types'

const PRIORITY_ORDER: Priority[] = ['high', 'medium', 'low']

export function buildClarificationEmailSubject(projectTitle: string): string {
  const name = projectTitle.trim() || 'Your Project'
  return `Project Clarification \u2013 ${name}`
}

export function buildClarificationEmailText(input: {
  projectTitle: string
  clientName?: string
  questions: QuestionItem[]
}): { subject: string; body: string } {
  const subject = buildClarificationEmailSubject(input.projectTitle)
  const greeting = `Dear ${input.clientName?.trim() || 'Client'},`

  const groupBlocks: string[] = []
  for (const priority of PRIORITY_ORDER) {
    const group = input.questions.filter((item) => item.priority === priority)
    if (!group.length) continue
    const lines = group.map((item, idx) => `${idx + 1}. ${item.question}`)
    groupBlocks.push(`${PRIORITY_LABELS[priority]} Priority\n${lines.join('\n')}`)
  }

  const questionsBlock = groupBlocks.length
    ? groupBlocks.join('\n\n')
    : '(No pending clarification questions at this time.)'

  const body = [
    greeting,
    '',
    'Thank you for sharing your project requirements with us.',
    '',
    'To help us understand your expectations better and proceed with the development, we would appreciate your clarification on the following questions:',
    '',
    questionsBlock,
    '',
    'Your responses will help us finalize the project requirements and plan the next steps effectively.',
    '',
    'Please feel free to share any additional details that you think may be helpful.',
    '',
    'Thank you for your time and cooperation.',
    '',
    'Best regards,',
    'BriefReady Team',
  ].join('\n')

  return { subject, body }
}

export function buildClarificationPdfEmail(input: {
  projectTitle: string
  clientName?: string
}): { subject: string; body: string } {
  const name = input.projectTitle.trim() || 'your project'
  const subject = buildClarificationEmailSubject(input.projectTitle)
  const greeting = `Dear ${input.clientName?.trim() || 'Client'},`

  const body = [
    greeting,
    '',
    'Thank you for sharing your project requirements with us.',
    '',
    `Please find attached the Project Clarification Questions document for ${name}.`,
    '',
    'To help us finalize the requirements and plan the next steps effectively, could you please review the questions in the attached PDF and reply with your responses?',
    '',
    'Please feel free to share any additional details that you think may be helpful.',
    '',
    'Thank you for your time and cooperation.',
    '',
    'Best regards,',
    'BriefReady Team',
  ].join('\n')

  return { subject, body }
}
