import { EditorView } from '@codemirror/view'
import { HighlightStyle } from '@codemirror/language'
import { tags } from '@lezer/highlight'

/** Page-style CodeMirror theme: no internal scroll, comfortable type. */
export const pageEditorTheme = EditorView.theme({
  '&': {
    fontSize: '16px',
    fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
    color: '#111827',
    backgroundColor: 'transparent',
  },
  '.cm-scroller': {
    overflow: 'visible',
    fontFamily: 'inherit',
    lineHeight: '1.7',
  },
  '.cm-content': {
    padding: '0',
    caretColor: '#111827',
  },
  '.cm-line': {
    padding: '0',
  },
  '&.cm-focused': {
    outline: 'none',
  },
  '.cm-activeLine': {
    backgroundColor: 'transparent',
  },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {
    backgroundColor: '#EEF2FF !important',
  },
  '.cm-cursor': {
    borderLeftColor: '#111827',
  },
  '.cm-placeholder': {
    color: '#D1D5DB',
    fontStyle: 'italic',
  },
})

export const editorHighlight = HighlightStyle.define([
  { tag: tags.heading1, fontSize: '1.75rem', fontWeight: '700', color: '#111827', lineHeight: '1.3' },
  { tag: tags.heading2, fontSize: '1.4rem', fontWeight: '700', color: '#111827', lineHeight: '1.35' },
  { tag: tags.heading3, fontSize: '1.2rem', fontWeight: '600', color: '#111827' },
  { tag: tags.heading4, fontSize: '1.05rem', fontWeight: '600', color: '#111827' },
  { tag: tags.heading5, fontSize: '1rem', fontWeight: '600', color: '#374151' },
  { tag: tags.heading6, fontSize: '0.95rem', fontWeight: '600', color: '#374151' },
  { tag: tags.strong, fontWeight: '700' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.strikethrough, textDecoration: 'line-through', color: '#9CA3AF' },
  { tag: tags.link, color: '#4F46E5', textDecoration: 'underline' },
  { tag: tags.url, color: '#9CA3AF' },
  { tag: tags.monospace, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.9em', backgroundColor: '#F3F4F6' },
  { tag: tags.quote, color: '#6B7280', fontStyle: 'italic' },
  { tag: tags.processingInstruction, color: '#D1D5DB' },
  { tag: tags.meta, color: '#D1D5DB' },
  { tag: tags.punctuation, color: '#D1D5DB' },
])
