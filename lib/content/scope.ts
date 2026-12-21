export type ScopeStep = {
  id: string
  letter: string
  title: string
  description: string
}

export const SCOPE_FRAMEWORK: ScopeStep[] = [
  {
    id: 'scan',
    letter: 'S',
    title: 'Scan',
    description: 'Reads the original client request.',
  },
  {
    id: 'capture',
    letter: 'C',
    title: 'Capture',
    description: 'Extracts confirmed requirements and verifies evidence.',
  },
  {
    id: 'organize',
    letter: 'O',
    title: 'Organize',
    description: 'Separates requirements, gaps and decisions.',
  },
  {
    id: 'prioritize',
    letter: 'P',
    title: 'Prioritize',
    description: 'Identifies important questions and blockers.',
  },
  {
    id: 'explain',
    letter: 'E',
    title: 'Explain & Export',
    description: 'Creates an editable brief and checklist.',
  },
]

export const AUDIENCES = [
  {
    id: 'freelancers',
    title: 'Freelancers',
    description: 'Turn unclear client messages into clear project scopes.',
  },
  {
    id: 'agencies',
    title: 'Agencies',
    description: 'Create consistent briefs across clients and teams.',
  },
  {
    id: 'product-teams',
    title: 'Product Teams',
    description: 'Understand stakeholder requests before committing development time.',
  },
]
