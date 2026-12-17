import {
  Decoration,
  EditorView,
  ViewPlugin,
  WidgetType,
} from '@codemirror/view'
import type { DecorationSet, ViewUpdate } from '@codemirror/view'
import { RangeSetBuilder } from '@codemirror/state'
import { syntaxTree } from '@codemirror/language'

/** Hidden markdown marks on inactive lines; shows widgets for bullets / HR / tasks. */
class BulletWidget extends WidgetType {
  toDOM() {
    const span = document.createElement('span')
    span.className = 'cm-bullet-widget'
    span.textContent = '•'
    return span
  }
}

class HrWidget extends WidgetType {
  toDOM() {
    const hr = document.createElement('hr')
    hr.className = 'cm-hr-widget'
    return hr
  }
}

class CheckboxWidget extends WidgetType {
  constructor(readonly checked: boolean, readonly from: number, readonly to: number) {
    super()
  }

  eq(other: CheckboxWidget) {
    return this.checked === other.checked && this.from === other.from
  }

  toDOM(view: EditorView) {
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.className = 'cm-task-checkbox'
    input.checked = this.checked
    input.addEventListener('mousedown', e => {
      e.preventDefault()
      e.stopPropagation()
    })
    input.addEventListener('click', e => {
      e.preventDefault()
      e.stopPropagation()
      const next = this.checked ? '[ ]' : '[x]'
      const text = view.state.doc.sliceString(this.from, this.to)
      const replaced = text.replace(/\[[ xX]\]/, next)
      view.dispatch({ changes: { from: this.from, to: this.to, insert: replaced } })
    })
    return input
  }

  ignoreEvent() {
    return false
  }
}

const HIDE_MARKS = new Set([
  'HeaderMark',
  'EmphasisMark',
  'StrikethroughMark',
  'CodeMark',
  'QuoteMark',
  'LinkMark',
  'URL',
])

function buildDecorations(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>()
  const cursorLine = view.state.doc.lineAt(view.state.selection.main.head).number

  for (const { from, to } of view.visibleRanges) {
    syntaxTree(view.state).iterate({
      from,
      to,
      enter(node) {
        const line = view.state.doc.lineAt(node.from)
        const active = line.number === cursorLine

        if (node.name === 'HorizontalRule' && !active) {
          builder.add(node.from, node.to, Decoration.replace({ widget: new HrWidget() }))
          return false
        }

        if ((node.name === 'ListMark' || node.name === 'TaskMarker') && !active) {
          const text = view.state.doc.sliceString(node.from, node.to)
          if (/^\[[ xX]\]$/.test(text.trim())) {
            builder.add(
              node.from,
              node.to,
              Decoration.replace({
                widget: new CheckboxWidget(/\[[xX]\]/.test(text), node.from, node.to),
              }),
            )
          } else if (/^[-*+]$/.test(text.trim()) || /^\d+\.$/.test(text.trim())) {
            builder.add(node.from, node.to, Decoration.replace({ widget: new BulletWidget() }))
          }
          return
        }

        if (!active && HIDE_MARKS.has(node.name)) {
          builder.add(node.from, node.to, Decoration.replace({}))
        }
      },
    })
  }

  return builder.finish()
}

export const markupPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet

    constructor(view: EditorView) {
      this.decorations = buildDecorations(view)
    }

    update(update: ViewUpdate) {
      if (update.docChanged || update.selectionSet || update.viewportChanged) {
        this.decorations = buildDecorations(update.view)
      }
    }
  },
  { decorations: v => v.decorations },
)

