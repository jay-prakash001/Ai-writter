import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import {
  EditorView, ViewPlugin, keymap, placeholder,
} from '@codemirror/view'
import type { ViewUpdate } from '@codemirror/view'
import { EditorSelection, EditorState } from '@codemirror/state'
import type { MutableRefObject } from 'react'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { markdown, markdownLanguage, markdownKeymap } from '@codemirror/lang-markdown'
import { GFM, Subscript, Superscript } from '@lezer/markdown'
import { languages } from '@codemirror/language-data'
import { syntaxHighlighting, syntaxTree } from '@codemirror/language'
import type { Frontmatter } from '../hooks/useDocument'
import type { ActiveFormats, EditorHandle } from './editor-types'
import { DEFAULT_ACTIVE_FORMATS } from './editor-types'
import { pageEditorTheme, editorHighlight } from '@shared/editor/theme'
import { markupPlugin } from '@shared/editor/markup-plugin'
import { indentListItemCmd, dedentListItemCmd } from '@shared/editor/list-commands'

export type SaveStatus = 'idle' | 'saving' | 'saved'

interface Props {
  filePath: string
  initialBody: string
  frontmatter: Frontmatter
  onSave: (markdown: string) => Promise<void>
  onSaveStatusChange: (status: SaveStatus) => void
  onFormatChange?: (formats: ActiveFormats) => void
}

// ── Active format detection ───────────────────────────────────────────────────

function getActiveFormats(state: EditorState): ActiveFormats {
  const pos = state.selection.main.head
  const result = { ...DEFAULT_ACTIVE_FORMATS }

  let cur: ReturnType<typeof syntaxTree>['resolveInner'] extends (...a: never[]) => infer R ? R : never
  cur = syntaxTree(state).resolveInner(pos, -1) as typeof cur

  while (cur) {
    switch (cur.name) {
      case 'StrongEmphasis': result.bold = true; break
      case 'Emphasis':       result.italic = true; break
      case 'Strikethrough':  result.strikethrough = true; break
      case 'ATXHeading1': case 'SetextHeading1': result.headingLevel = 1; break
      case 'ATXHeading2': case 'SetextHeading2': result.headingLevel = 2; break
      case 'ATXHeading3': result.headingLevel = 3; break
      case 'ATXHeading4': result.headingLevel = 4; break
      case 'ATXHeading5': result.headingLevel = 5; break
      case 'ATXHeading6': result.headingLevel = 6; break
      case 'Blockquote':  result.blockquote = true; break
      case 'BulletList':  result.bulletList = true; break
      case 'OrderedList': result.numberedList = true; break
    }
    cur = cur.parent as typeof cur
  }

  return result
}

// ── Editor commands ───────────────────────────────────────────────────────────
// Write-specific toolbar integration. These are not shared because they assume
// a rich-text editing context with a Toolbar component — not appropriate for
// the minimal drawer editor.

function wrapInlineMark(view: EditorView, open: string, close: string) {
  const { state } = view
  const { from, to, empty } = state.selection.main

  if (empty) {
    const word = state.wordAt(from)
    if (word) {
      const text = state.doc.sliceString(word.from, word.to)
      view.dispatch({
        changes: { from: word.from, to: word.to, insert: `${open}${text}${close}` },
        selection: EditorSelection.cursor(word.from + open.length + text.length + close.length),
        scrollIntoView: true,
      })
    } else {
      view.dispatch({
        changes: { from, insert: `${open}${close}` },
        selection: EditorSelection.cursor(from + open.length),
        scrollIntoView: true,
      })
    }
    view.focus()
    return
  }

  const docLen = state.doc.length
  const before = state.doc.sliceString(Math.max(0, from - open.length), from)
  const after  = state.doc.sliceString(to, Math.min(docLen, to + close.length))

  if (before === open && after === close) {
    view.dispatch({
      changes: [
        { from: from - open.length, to: from, insert: '' },
        { from: to, to: to + close.length, insert: '' },
      ],
      selection: EditorSelection.range(from - open.length, to - open.length),
      scrollIntoView: true,
    })
  } else {
    const text = state.doc.sliceString(from, to)
    view.dispatch({
      changes: { from, to, insert: `${open}${text}${close}` },
      selection: EditorSelection.range(from + open.length, from + open.length + text.length),
      scrollIntoView: true,
    })
  }
  view.focus()
}

function getSelectedLines(state: EditorState) {
  const { from, to } = state.selection.main
  const first = state.doc.lineAt(from).number
  const last  = state.doc.lineAt(to).number
  const lines = []
  for (let n = first; n <= last; n++) lines.push(state.doc.line(n))
  return lines
}

function setHeadingCmd(view: EditorView, level: 0 | 1 | 2 | 3 | 4 | 5 | 6) {
  const lines = getSelectedLines(view.state)
  const prefix = level === 0 ? '' : '#'.repeat(level) + ' '
  const changes = lines.flatMap(line => {
    const m = line.text.match(/^#{1,6} /)
    if (m) return [{ from: line.from, to: line.from + m[0].length, insert: prefix }]
    if (level === 0) {
      // Defensive: clear setext-style underlines (=== or ---) if they somehow
      // exist in the document. Setext heading parsing is disabled at the parser
      // level (see { remove: ['SetextHeading'] } in the markdown() config), but
      // documents created before the fix may still contain these patterns.
      const nextLineNum = line.number + 1
      if (nextLineNum <= view.state.doc.lines) {
        const nextLine = view.state.doc.line(nextLineNum)
        if (/^(-{2,}|={2,})\s*$/.test(nextLine.text)) {
          // Remove \n + underline line (+ trailing \n if not end of doc) for clean deletion
          const deleteEnd = nextLine.to < view.state.doc.length ? nextLine.to + 1 : nextLine.to
          return [{ from: line.to, to: deleteEnd, insert: '' }]
        }
      }
    }
    return [{ from: line.from, to: line.from, insert: prefix }]
  })
  view.dispatch({ changes, scrollIntoView: true })
  view.focus()
}

function togglePrefixCmd(view: EditorView, prefix: string) {
  const lines = getSelectedLines(view.state)
  const allHave = lines.every(l => l.text.startsWith(prefix))
  const changes = lines.flatMap(line => {
    if (allHave) return [{ from: line.from, to: line.from + prefix.length, insert: '' }]
    if (!line.text.startsWith(prefix)) return [{ from: line.from, to: line.from, insert: prefix }]
    return []
  })
  view.dispatch({ changes, scrollIntoView: true })
  view.focus()
}

function toggleBulletListCmd(view: EditorView) {
  const lines = getSelectedLines(view.state)
  const bulletRe = /^[-*+] /
  const numRe    = /^\d+\. /
  const allBullet = lines.every(l => bulletRe.test(l.text))

  const changes = lines.flatMap((line, i) => {
    const isBullet  = bulletRe.test(line.text)
    const isNumered = numRe.test(line.text)
    if (allBullet && isBullet) {
      const m = line.text.match(bulletRe)!
      return [{ from: line.from, to: line.from + m[0].length, insert: '' }]
    }
    if (!allBullet && isNumered) {
      const m = line.text.match(numRe)!
      return [{ from: line.from, to: line.from + m[0].length, insert: '- ' }]
    }
    if (!allBullet && !isBullet) {
      return [{ from: line.from, to: line.from, insert: '- ' }]
    }
    return []
  })
  view.dispatch({ changes, scrollIntoView: true })
  view.focus()
}

function toggleNumberedListCmd(view: EditorView) {
  const lines = getSelectedLines(view.state)
  const bulletRe = /^[-*+] /
  const numRe    = /^\d+\. /
  const allNum = lines.every(l => numRe.test(l.text))

  let counter = 1
  const changes = lines.flatMap(line => {
    const isBullet  = bulletRe.test(line.text)
    const isNumered = numRe.test(line.text)

    if (allNum && isNumered) {
      const m = line.text.match(numRe)!
      counter++
      return [{ from: line.from, to: line.from + m[0].length, insert: '' }]
    }
    if (!allNum && isBullet) {
      const m = line.text.match(bulletRe)!
      return [{ from: line.from, to: line.from + m[0].length, insert: `${counter++}. ` }]
    }
    if (!allNum && !isNumered) {
      return [{ from: line.from, to: line.from, insert: `${counter++}. ` }]
    }
    counter++
    return []
  })
  view.dispatch({ changes, scrollIntoView: true })
  view.focus()
}

function insertHorizontalRuleCmd(view: EditorView) {
  const { state } = view
  const line = state.doc.lineAt(state.selection.main.from)
  // Always separate --- from preceding text with a blank line.
  // Without the blank line, lezer-markdown parses "text\n---" as SetextHeading2
  // rather than HorizontalRule, causing the paragraph to silently appear as H2.
  const insert = line.text.trim() === '' ? '---\n' : '\n\n---\n'
  view.dispatch({
    changes: { from: line.to, to: line.to, insert },
    selection: EditorSelection.cursor(line.to + insert.length),
    scrollIntoView: true,
  })
  view.focus()
}

function toggleCheckboxCmd(view: EditorView) {
  const lines = getSelectedLines(view.state)
  const checkRe = /^- \[[ xX]\] / // GFM supports [x] and [X] as checked states
  const bulletRe = /^[-*+] /
  const numRe = /^\d+\. /
  const allCheck = lines.every(l => checkRe.test(l.text))

  const changes = lines.flatMap(line => {
    if (allCheck) {
      // Remove checkbox prefix, leaving plain text
      return [{ from: line.from, to: line.from + line.text.match(checkRe)![0].length, insert: '' }]
    }
    const bulletMatch = line.text.match(bulletRe)
    if (bulletMatch) {
      // Replace bullet with checkbox
      return [{ from: line.from, to: line.from + bulletMatch[0].length, insert: '- [ ] ' }]
    }
    const numMatch = line.text.match(numRe)
    if (numMatch) {
      // Replace numbered prefix with checkbox
      return [{ from: line.from, to: line.from + numMatch[0].length, insert: '- [ ] ' }]
    }
    // Plain line — prepend checkbox
    return [{ from: line.from, to: line.from, insert: '- [ ] ' }]
  })
  view.dispatch({ changes, scrollIntoView: true })
  view.focus()
}

function captureSelectionCmd(
  view: EditorView,
  capturedRangeRef: MutableRefObject<{ from: number; to: number } | null>,
) {
  const { from, to } = view.state.selection.main
  capturedRangeRef.current = { from, to }
}

function linkCmd(
  view: EditorView,
  url: string,
  capturedRangeRef: MutableRefObject<{ from: number; to: number } | null>,
) {
  const range = capturedRangeRef.current ?? view.state.selection.main
  capturedRangeRef.current = null

  const { from, to } = range
  const selectedText = view.state.doc.sliceString(from, to)
  const label = selectedText.length > 0 ? selectedText : url
  const md = `[${label}](${url})`

  view.dispatch({
    changes: { from, to, insert: md },
    selection: EditorSelection.cursor(from + md.length),
    scrollIntoView: true,
  })
  view.focus()
}

function linkWithLabelCmd(
  view: EditorView,
  label: string,
  url: string,
  capturedRangeRef: MutableRefObject<{ from: number; to: number } | null>,
) {
  const range = capturedRangeRef.current ?? view.state.selection.main
  capturedRangeRef.current = null

  const { from, to } = range
  const md = `[${label}](${url})`

  view.dispatch({
    changes: { from, to, insert: md },
    selection: EditorSelection.cursor(from + md.length),
    scrollIntoView: true,
  })
  view.focus()
}

// ── Editor component ──────────────────────────────────────────────────────────

const Editor = forwardRef<EditorHandle, Props>(function Editor(
  { initialBody, onSave, onSaveStatusChange, onFormatChange },
  ref,
) {
  const containerRef      = useRef<HTMLDivElement>(null)
  const debounceRef       = useRef<ReturnType<typeof setTimeout> | null>(null)
  const viewRef           = useRef<EditorView | null>(null)
  const capturedRangeRef  = useRef<{ from: number; to: number } | null>(null)
  const onSaveRef         = useRef(onSave)
  const onFormatChangeRef = useRef(onFormatChange)
  onSaveRef.current         = onSave
  onFormatChangeRef.current = onFormatChange

  useImperativeHandle(ref, () => ({
    bold()               { if (viewRef.current) wrapInlineMark(viewRef.current, '**', '**') },
    italic()             { if (viewRef.current) wrapInlineMark(viewRef.current, '_', '_') },
    underline()          { if (viewRef.current) wrapInlineMark(viewRef.current, '<u>', '</u>') },
    strikethrough()      { if (viewRef.current) wrapInlineMark(viewRef.current, '~~', '~~') },
    setHeading(level)    { if (viewRef.current) setHeadingCmd(viewRef.current, level) },
    toggleBlockquote()   { if (viewRef.current) togglePrefixCmd(viewRef.current, '> ') },
    toggleBulletList()   { if (viewRef.current) toggleBulletListCmd(viewRef.current) },
    toggleNumberedList() { if (viewRef.current) toggleNumberedListCmd(viewRef.current) },
    insertHorizontalRule() { if (viewRef.current) insertHorizontalRuleCmd(viewRef.current) },
    toggleCheckbox()       { if (viewRef.current) toggleCheckboxCmd(viewRef.current) },
    captureSelection()         { if (viewRef.current) captureSelectionCmd(viewRef.current, capturedRangeRef) },
    link(url)                  { if (viewRef.current) linkCmd(viewRef.current, url, capturedRangeRef) },
    linkWithLabel(label, url)  { if (viewRef.current) linkWithLabelCmd(viewRef.current, label, url, capturedRangeRef) },
    focus()              { viewRef.current?.focus() },
    replaceDocument(markdown) {
      const view = viewRef.current
      if (!view) return
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: markdown },
        selection: EditorSelection.cursor(markdown.length),
        scrollIntoView: true,
      })
    },
    getSelection() {
      const view = viewRef.current
      if (!view) return ''
      const { from, to } = view.state.selection.main
      return from === to ? '' : view.state.doc.sliceString(from, to)
    },
  }), [])

  useEffect(() => {
    if (!containerRef.current) return

    const view = new EditorView({
      state: EditorState.create({
        doc: initialBody,
        extensions: [
          history(),
          keymap.of([
            // ⌘S / Ctrl+S: flush autosave debounce and write immediately
            {
              key: 'Mod-s',
              run: () => {
                if (debounceRef.current) {
                  clearTimeout(debounceRef.current)
                  debounceRef.current = null
                }
                const content = viewRef.current?.state.doc.toString() ?? ''
                onSaveStatusChange('saving')
                onSaveRef.current(content)
                  .then(() => onSaveStatusChange('saved'))
                  .catch(console.error)
                return true
              },
            },
            { key: 'Tab',       run: indentListItemCmd },
            { key: 'Shift-Tab', run: dedentListItemCmd },
            { key: 'Tab',       run: () => true },
            { key: 'Shift-Tab', run: () => true },
            // Inline formatting shortcuts — must come before defaultKeymap so the browser
            // does not intercept ⌘+I (which triggers native italic/paragraph-highlight).
            { key: 'Mod-b', run: (v) => { wrapInlineMark(v, '**', '**'); return true } },
            { key: 'Mod-i', run: (v) => { wrapInlineMark(v, '_', '_');   return true } },
            { key: 'Mod-u', run: (v) => { wrapInlineMark(v, '<u>', '</u>'); return true } },
            ...markdownKeymap,
            ...defaultKeymap,
            ...historyKeymap,
          ]),
          // Scroll the outer overflow-y:auto container to keep the cursor in view.
          // pageEditorTheme sets cm-scroller to overflow:visible so CodeMirror's
          // internal scroll-into-view has no effect — we must do it ourselves.
          // scrollDOM.parentElement starts above cm-scroller (CodeMirror public API).
          ViewPlugin.fromClass(class {
            update(update: ViewUpdate) {
              if (!update.selectionSet && !update.docChanged) return
              requestAnimationFrame(() => {
                const BOTTOM_MARGIN = 40 // clears 24px status bar + breathing room
                const TOP_MARGIN = 40    // symmetric — toolbar sits outside scroll container
                const head = update.view.state.selection.main.head
                const coords = update.view.coordsAtPos(head)
                if (!coords) return
                let el: HTMLElement | null = update.view.scrollDOM.parentElement
                while (el) {
                  const ov = window.getComputedStyle(el).overflowY
                  if (ov === 'auto' || ov === 'scroll') break
                  el = el.parentElement
                }
                if (!el) return
                const rect = el.getBoundingClientRect()
                if (coords.bottom + BOTTOM_MARGIN > rect.bottom) {
                  el.scrollTop += coords.bottom + BOTTOM_MARGIN - rect.bottom
                } else if (coords.top < rect.top + TOP_MARGIN) {
                  el.scrollTop -= rect.top + TOP_MARGIN - coords.top
                }
              })
            }
          }),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({ spellcheck: 'true' }),
          markdown({
            base: markdownLanguage,
            extensions: [
              GFM, Subscript, Superscript,
              // Disable Setext heading parsing ("text\n---" = H2, "text\n===" = H1).
              // In a WYSIWYG-style editor Setext headings are a constant source of
              // mis-parses: any --- horizontal rule immediately following text silently
              // turns the paragraph into an H2. Removing the parser means --- is always
              // a HorizontalRule and headings must use ATX syntax (# / ## / ###).
              { remove: ['SetextHeading'] },
            ],
            codeLanguages: languages,
          }),
          syntaxHighlighting(editorHighlight),
          pageEditorTheme,
          placeholder('Start writing…'),
          markupPlugin,
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              const content = update.state.doc.toString()
              onSaveStatusChange('saving')
              if (debounceRef.current) clearTimeout(debounceRef.current)
              debounceRef.current = setTimeout(() => {
                debounceRef.current = null
                onSaveRef.current(content)
                  .then(() => onSaveStatusChange('saved'))
                  .catch(console.error)
              }, 1000)
            }
            if ((update.docChanged || update.selectionSet) && onFormatChangeRef.current) {
              onFormatChangeRef.current(getActiveFormats(update.state))
            }
          }),
        ],
      }),
      parent: containerRef.current,
    })

    viewRef.current = view
    // Prevent the contenteditable from capturing focus on mount — the user
    // should click to focus rather than having the cursor land on the title line
    // and briefly expose its raw markdown syntax.
    // requestAnimationFrame ensures the blur fires after the initial paint,
    // closing a narrow browser race where the contenteditable refocuses on layout.
    requestAnimationFrame(() => view.contentDOM.blur())

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current)
        onSaveRef.current(view.state.doc.toString()).catch(console.error)
      }
      view.destroy()
    }
  }, [initialBody])

  return <div ref={containerRef} className="cm-md-editor" />
})

export default Editor
