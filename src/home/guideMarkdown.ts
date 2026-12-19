import { guideDate } from './guidePreview'

// Serialize only the article, never the navigation, reactions or account UI.
// Interactive sections supply their full set of choices, even when collapsed.
const page = 'https://hello.showers.dev/projects/agent-workflow'

function markdown(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? ''
  if (!(node instanceof HTMLElement)) return ''
  if (node.dataset.markdown) return node.dataset.markdown + '\n\n'
  if (node.tagName === 'PRE') return '\n```text\n' + node.textContent + '\n```\n\n'
  if (node.matches('button, img, figcaption, [data-skip-md], [aria-hidden="true"]')) return ''

  const content = Array.from(node.childNodes, markdown).join('')
  const text = content.trim()
  if (!text) return ''
  switch (node.tagName) {
    case 'H2': return '## ' + text + '\n\n'
    case 'H3':
    case 'H4': return '### ' + text + '\n\n'
    case 'P': return (node.classList.contains('italic') ? '*' + text + '*' : text) + '\n\n'
    case 'BLOCKQUOTE': return '> ' + text + '\n\n'
    case 'STRONG': return '**' + text + '**'
    case 'EM': return '*' + text + '*'
    case 'CODE': return '`' + text + '`'
    case 'A': {
      const url = new URL(node.getAttribute('href')!, page)
      if (url.pathname.endsWith('/read')) url.pathname = '/projects/agent-workflow'
      return '[' + text + '](' + url.href + ')'
    }
    case 'SUMMARY': {
      const name = node.querySelector('[data-reference]')?.textContent
      return '### ' + name + '\n\n'
    }
    case 'DT': return '**' + text + '**\n\n'
    case 'DD': return text + '\n\n'
    case 'UL':
    case 'OL': return text + '\n\n'
    case 'LI': {
      const list = node.parentElement!
      if (list.hasAttribute('data-workflow')) return text + '\n\n'
      const marker = list.tagName === 'UL' ? '-' : Array.from(list.children).indexOf(node) + 1 + '.'
      return marker + ' ' + text + '\n'
    }
    case 'DIV':
    case 'SECTION':
    case 'ASIDE':
    case 'DETAILS': return text + '\n\n'
    default: return content
  }
}

export function guideMarkdown(article: HTMLElement) {
  const body = Array.from(article.querySelectorAll(':scope > section'), markdown).join('')
  return '# How I work with AI\n\n[Andrew Showers](' + page + ') · Updated ' + guideDate + '\n\n' + body.trim() + '\n'
}
