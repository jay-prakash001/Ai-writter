import { EditorSelection } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'

const LIST_RE = /^(\s*)([-*+]|\d+\.)\s+/
const INDENT = '  '

/** Indent the current list item when a parent list item exists. */
export function indentListItemCmd(view: EditorView): boolean {
  const { state } = view
  const line = state.doc.lineAt(state.selection.main.head)
  const match = line.text.match(LIST_RE)
  if (!match) return false

  // Only allow indent when the previous line is a list item (parent in scope)
  if (line.number > 1) {
    const prev = state.doc.line(line.number - 1)
    if (!LIST_RE.test(prev.text)) return false
  } else {
    return false
  }

  view.dispatch({
    changes: { from: line.from, insert: INDENT },
    selection: EditorSelection.cursor(state.selection.main.head + INDENT.length),
    scrollIntoView: true,
  })
  return true
}

/** Dedent the current list item. */
export function dedentListItemCmd(view: EditorView): boolean {
  const { state } = view
  const line = state.doc.lineAt(state.selection.main.head)
  if (!LIST_RE.test(line.text)) return false
  if (!line.text.startsWith(INDENT)) return false

  view.dispatch({
    changes: { from: line.from, to: line.from + INDENT.length, insert: '' },
    selection: EditorSelection.cursor(Math.max(line.from, state.selection.main.head - INDENT.length)),
    scrollIntoView: true,
  })
  return true
}
