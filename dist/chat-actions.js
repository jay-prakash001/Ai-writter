(function () {
  const SCRIPT_VERSION = '20261217-2'
  const state = window.__favWriterChatUploadState || {
    files: [],
    processing: false,
    panel: null,
    status: '',
  }
  window.__favWriterChatUploadState = state

  function extractMarkdown(content) {
    const match = content.match(/```(?:markdown|md)[^\S\r\n]*(?:\r?\n)([\s\S]*?)(?:\r?\n)?[ \t]*```/i)
    return match ? match[1].trimEnd() : null
  }

  function updateUploadUI() {
    const panel = state.panel
    if (!panel) return
    const row = panel.querySelector('[data-fav-upload-list]')
    if (!row) return

    row.replaceChildren()
    row.style.cssText = state.files.length || state.status
      ? 'display:flex;flex-wrap:wrap;align-items:center;gap:.375rem;padding:.5rem .75rem;border-top:1px solid #e5e7eb;font-size:.75rem;color:#4b5563'
      : 'display:none'

    for (const file of state.files) {
      const chip = document.createElement('span')
      chip.style.cssText = 'display:inline-flex;align-items:center;gap:.25rem;max-width:100%;padding:.2rem .4rem;border-radius:.375rem;background:#f3f4f6'
      const name = document.createElement('span')
      name.textContent = file.name
      name.title = file.name
      name.style.cssText = 'max-width:12rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap'
      const remove = document.createElement('button')
      remove.type = 'button'
      remove.textContent = '×'
      remove.setAttribute('aria-label', `Remove ${file.name}`)
      remove.disabled = state.processing
      remove.addEventListener('click', () => {
        state.files = state.files.filter(candidate => candidate !== file)
        updateUploadUI()
      })
      chip.append(name, remove)
      row.append(chip)
    }

    if (state.status) {
      const message = document.createElement('span')
      message.textContent = state.status
      message.setAttribute('role', 'status')
      row.append(message)
    }
  }

  function queueFiles(files, textarea) {
    const known = new Set(state.files.map(file => `${file.name}:${file.size}:${file.lastModified}`))
    state.files.push(...files.filter(file => {
      const key = `${file.name}:${file.size}:${file.lastModified}`
      if (known.has(key)) return false
      known.add(key)
      return true
    }))

    if (!textarea.value.trim() && state.files.length) {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
      setter?.call(textarea, 'Please inspect the attached file(s) and follow my instructions.')
      textarea.dispatchEvent(new Event('input', { bubbles: true }))
    }
    updateUploadUI()
  }

  function installUploadControls() {
    const textarea = document.querySelector('textarea[placeholder="Ask anything…"]')
    const footer = textarea?.parentElement
    const panel = footer?.parentElement
    if (!textarea || !footer || !panel) return

    state.panel = panel
    if (footer.querySelector('button[aria-label="Upload files"]')) return
    if (footer.querySelector('[data-fav-upload-button]')) return

    const input = document.createElement('input')
    input.type = 'file'
    input.multiple = true
    input.accept = '.pdf,.docx,.docm,.dotx,.dotm,.xlsx,.xlsm,.xltx,.xltm,.pptx,.pptm,.potx,.ppsx,.ppsm,.odt,.ods,.odp,.odg,.rtf,.csv,.md,.markdown,.txt,.text,.log,.json,.xml,.yaml,.yml,.tsv,.svg,.html,.htm,.epub,.tex,.latex,.zip,.png,.jpg,.jpeg,.webp,.bmp,.tif,.tiff,image/*'
    input.style.display = 'none'
    input.addEventListener('change', () => {
      const selected = Array.from(input.files || [])
      input.value = ''
      queueFiles(selected, textarea)
    })

    const button = document.createElement('button')
    button.type = 'button'
    button.title = 'Upload files'
    button.setAttribute('aria-label', 'Upload files')
    button.dataset.favUploadButton = 'true'
    button.style.cssText = 'width:2rem;height:2rem;flex:none;border:1px solid #e5e7eb;border-radius:.375rem;color:#4b5563;background:white;display:flex;align-items:center;justify-content:center'
    button.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M5.5 8.5 9.9 4.1a2.1 2.1 0 0 1 3 3l-5.7 5.7a3.2 3.2 0 0 1-4.5-4.5l5.5-5.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    button.addEventListener('click', () => input.click())
    button.addEventListener('dragover', event => {
      event.preventDefault()
      event.dataTransfer.dropEffect = 'copy'
    })
    button.addEventListener('drop', event => {
      event.preventDefault()
      queueFiles(Array.from(event.dataTransfer.files), textarea)
    })

    const row = document.createElement('div')
    row.dataset.favUploadList = 'true'
    row.style.display = 'none'
    panel.insertBefore(row, footer)
    footer.insertBefore(button, textarea)
    footer.insertBefore(input, button)
    if (panel.dataset.favUploadDrop !== 'true') {
      panel.dataset.favUploadDrop = 'true'
      panel.addEventListener('dragover', event => {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
      })
      panel.addEventListener('drop', event => {
        event.preventDefault()
        queueFiles(Array.from(event.dataTransfer.files), textarea)
      })
    }
    updateUploadUI()
  }

  function installAttachmentForwarding() {
    if (state.fetchVersion === SCRIPT_VERSION) return
    state.fetchVersion = SCRIPT_VERSION
    const originalFetch = window.fetch.bind(window)

    window.fetch = async (resource, options) => {
      const url = typeof resource === 'string' ? resource : resource?.url
      const method = options?.method?.toUpperCase() || 'GET'
      if (!url?.endsWith('/api/chat') || method !== 'POST' || !state.files.length) {
        return originalFetch(resource, options)
      }

      const files = [...state.files]
      const payload = JSON.parse(options.body)
      const message = [...payload.messages].reverse().find(item => item.role === 'user')
      if (!message) return originalFetch(resource, options)

      state.processing = true
      state.status = 'Reading attached files…'
      updateUploadUI()
      try {
        const { extractFileContent } = await import(`/chat-extract/file-extraction.js?${SCRIPT_VERSION}`)
        const extracted = []
        for (const file of files) {
          state.status = `Reading ${file.name}…`
          updateUploadUI()
          extracted.push({ name: file.name, content: await extractFileContent(file) })
        }

        message.content += '\n\n' + extracted.map(({ name, content }) =>
          `--- BEGIN ATTACHED FILE: ${name} ---\n${content}\n--- END ATTACHED FILE: ${name} ---`,
        ).join('\n\n')

        state.files = state.files.filter(file => !files.includes(file))
        updateUploadUI()
        try {
          const response = await originalFetch(resource, {
            ...options,
            body: JSON.stringify(payload),
          })
          if (!response.ok) state.files = [...files, ...state.files]
          return response
        } catch (error) {
          state.files = [...files, ...state.files]
          throw error
        } finally {
          updateUploadUI()
        }
      } finally {
        state.processing = false
        state.status = ''
        updateUploadUI()
      }
    }
  }

  function replaceOpenEditor(markdown) {
    const editor = document.querySelector('.cm-content[contenteditable="true"], .cm-content')
    if (!editor) throw new Error('Could not find the open document editor')

    editor.focus()
    document.execCommand('selectAll')
    const clipboard = new DataTransfer()
    clipboard.setData('text/plain', markdown)
    const paste = new ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
      clipboardData: clipboard,
    })
    editor.dispatchEvent(paste)
    if (!paste.defaultPrevented) {
      throw new Error('Could not update the open document editor')
    }
  }

  function addActions() {
    installUploadControls()
    document.querySelectorAll('.mr-6.bg-surface-subtle').forEach(bubble => {
      const wrapper = bubble.parentElement
      if (!wrapper || wrapper.dataset.aiActions === 'true') return

      const markdown = extractMarkdown(bubble.textContent || '')
      if (!markdown) return
      if (wrapper.querySelector('button[aria-label="Apply changes"]')) {
        wrapper.dataset.aiActions = 'true'
        return
      }

      wrapper.dataset.aiActions = 'true'
      const actions = document.createElement('div')
      actions.style.cssText = 'display:flex;justify-content:flex-end;gap:.5rem;margin-top:.25rem;margin-right:1.5rem'

      const dismiss = document.createElement('button')
      dismiss.type = 'button'
      dismiss.textContent = 'Dismiss'
      dismiss.style.cssText = 'padding:.25rem .5rem;font-size:.75rem;border:1px solid #e5e7eb;border-radius:.375rem;color:#4b5563;background:white'

      const apply = document.createElement('button')
      apply.type = 'button'
      apply.textContent = 'Apply changes'
      apply.style.cssText = 'padding:.25rem .5rem;font-size:.75rem;border:0;border-radius:.375rem;color:white;background:#2563eb'

      dismiss.addEventListener('click', () => actions.remove())

      apply.addEventListener('click', async () => {
        apply.disabled = true
        apply.textContent = 'Applying…'
        const file = new URLSearchParams(window.location.search).get('file')
        if (!file) {
          apply.textContent = 'Open a document first'
          apply.disabled = false
          return
        }

        try {
          const getResponse = await fetch(`/api/document?file=${encodeURIComponent(file)}`)
          if (!getResponse.ok) throw new Error('Could not read the current document')
          const current = await getResponse.json()
          const h1 = markdown.match(/^#\s+(.+?)$/m)
          const frontmatter = h1
            ? { ...current.frontmatter, title: h1[1].trim() }
            : current.frontmatter

          const putResponse = await fetch('/api/document', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ file, frontmatter, body: markdown }),
          })
          if (!putResponse.ok) {
            const error = await putResponse.json().catch(() => ({ error: 'Could not apply changes' }))
            throw new Error(error.error)
          }

          replaceOpenEditor(markdown)
          actions.replaceChildren(
            Object.assign(document.createElement('span'), {
              textContent: 'Applied to document',
            }),
          )
          const status = actions.firstElementChild
          if (status) status.style.cssText = 'font-size:.75rem;color:#6b7280'
        } catch (error) {
          apply.disabled = false
          apply.textContent = 'Apply changes'
          const message = document.createElement('p')
          message.textContent = `⚠ ${error instanceof Error ? error.message : 'Could not apply changes'}`
          message.style.cssText = 'margin-left:auto;font-size:.75rem;color:#b91c1c'
          actions.append(message)
        }
      })

      actions.append(dismiss, apply)
      wrapper.append(actions)
    })
  }

  const observer = new MutationObserver(addActions)
  observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true })
  installAttachmentForwarding()
  addActions()
})()
