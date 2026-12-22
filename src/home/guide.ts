import { createContext } from 'react'

// The guide lives at /projects/agent-workflow. Its id also names its row in
// the database, which is what visitors like.
export const guideId = 'agent-workflow'
export const readerPath = '/projects/' + guideId + '/read'
export const readerTitle = 'How I work with AI · Reader view'
export const chapterIds = ['overview', 'workflow', 'decisions', 'architecture', 'limitations']
export const guideDate = '19 December 2026'

export function chapterLabel(index: number, label: string) {
  return String(index + 1).padStart(2, '0') + ' / ' + label
}

export function chapterMarkdown(index: number, label: string, title: string) {
  return '## ' + chapterLabel(index, label) + ' — ' + title
}

export const workflowSteps = [
  ['plan', 'Plan with Claude'],
  ['queue', 'Assign the issue'],
  ['pickup', 'Pick up work'],
  ['run', 'Build and test'],
  ['pr', 'Open a PR'],
  ['review', 'Review changes'],
  ['ship', 'Merge and deploy'],
]

// True inside the reader view, which shows every choice as plain text.
export const ReaderMode = createContext(false)
