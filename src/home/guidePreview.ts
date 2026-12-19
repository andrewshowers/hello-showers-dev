import { createContext } from 'react'

export const PersonalStyle = createContext(false)

// Only the combined guide has a database item. Earlier drafts are local previews.
export const guideId = 'agent-workflow'
export const originalId = 'agent-workflow-original'
export const originalPath = '/projects/' + originalId
export const variantId = 'agent-workflow-personalized'
export const variantPath = '/projects/' + variantId
export const comparisonPath = variantPath + '/compare'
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

// A link to a specific workflow step should open that chapter in both panes.
export function chapterFor(hash: string) {
  const id = hash.slice(1)
  if (workflowSteps.some(([anchor]) => anchor === id)) return 'workflow'
  return chapterIds.includes(id) ? id : 'overview'
}

export const readerPath = '/projects/' + guideId + '/read'
export const ReaderMode = createContext(false)
