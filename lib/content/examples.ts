export type RequestExample = {
  id: string
  label: string
  request: string
}

export const REQUEST_EXAMPLES: RequestExample[] = [
  {
    id: 'ecommerce',
    label: 'E-commerce website',
    request:
      "Hi! I run a small handmade ceramics business and I need an online store. People should be able to browse products, pay by card, and I want to manage orders myself without touching code. It should look modern. I'd like to launch next month but I'm not sure what my budget is yet.",
  },
  {
    id: 'mobile-app',
    label: 'Mobile application',
    request:
      "We need a mobile app for our gym members. Members should be able to book classes and cancel up to an hour before. Push notifications for class reminders would be nice. We'd also like a way to track attendance. We already have a website with our class timetable on it.",
  },
  {
    id: 'portfolio',
    label: 'Portfolio website',
    request:
      'Can you redo the website for our architecture studio? We want a portfolio page with photos of our projects, an about section and a contact form. Our designer will send us the logos. It should be finished by June.',
  },
  {
    id: 'ai-platform',
    label: 'AI-powered platform',
    request:
      'Build an AI platform that generates lesson plans for teachers. Teachers log in, type a topic and grade level, and get a downloadable lesson plan they can edit. Schools also want a dashboard to see how many plans their teachers created. It has to be really secure because it is for schools.',
  },
]
