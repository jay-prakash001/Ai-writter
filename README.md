# My Editor

Hi — I built this writing app for you.

It runs on your computer and saves your work as ordinary markdown (`.md`) files. Those are plain text files you fully own; nothing is locked in a proprietary format.

**Version:** 0.5 Alpha

---

## What I built for you

- A clean place to write, with a formatting toolbar when you need it
- Open, create, and switch between your markdown files
- Recent files on the first screen so you can jump back in quickly
- Autosave — about a second after you stop typing, your file is saved
- Document details (title, author, status, project, tags) without touching technical YAML
- An optional AI writing assistant that can talk about the piece you have open

Your `.md` file on disk is always the real document.

---

## How you’ll use it

When I start the app for you, your browser should open on its own to:

**http://localhost:3000**

You’ll land on a home screen. From there you can browse for a file or reopen something recent.

If I give you a direct link to a specific file, it will look like this:

```
http://localhost:3000?file=/path/to/your-file.md
```

You don’t need to install anything, run commands, or click a link yourself — that’s my side.

---

## How writing works

### Clean view vs edit view

| When… | You see… |
|---|---|
| Your cursor is on a line | The raw markdown (`## Heading`, `**bold**`, links, etc.) |
| You’re looking at other lines | Polished formatting — headings look like headings, links look clickable |

Click a line to edit it. Click away and the “code-looking” symbols hide again.

### Formatting toolbar

The toolbar sits under the top bar. Collapse it with the controls icon (⊟) at the top-right when you want a quieter page.

- **Style** — Paragraph, Heading 1–6, Quote  
- **Text** — Bold, Italic, Underline, Strikethrough  
- **Blocks** — Bullet list, Numbered list, Blockquote  
- **Insert** — Divider (horizontal rule), Link  
- **Open file** — folder icon on the left  

Select text first, then format it. If nothing is selected, formatting applies at the cursor. Clicking the same format again turns it off.

### Useful shortcuts

| Shortcut | What it does |
|---|---|
| `Ctrl+S` (Windows) / `⌘S` (Mac) | Save right away |
| `Ctrl+Z` / `⌘Z` | Undo |
| `Ctrl+Y` or `⌘⇧Z` | Redo |
| `Enter` in a list | Continue the list |
| `Backspace` on an empty list item | Remove the list marker |
| `Tab` on a list item | Indent (sub-bullet) |
| `Shift+Tab` on a list item | Outdent |

### Checklists

```
- [ ] Still to do
- [x] Done
```

- Click the **checkbox** to tick/untick  
- Click the **words** to edit the text  

(Need a space inside the brackets: `- [ ]`, not `- []`.)

### Links

Type a markdown link, or use the Link button. On other lines it shows as a normal blue link — click to open, click beside it (or use arrow keys) to edit.

### Lists

Start with `- ` or `1. `. Use Tab / Shift+Tab to nest or un-nest items.

### Dividers

Type `---` alone on a line. When you’re not editing that line, it becomes a full-width line across the page.

### Autosave

After you pause typing for about a second, the file saves. The top bar briefly shows **Saving…** then **Saved**. Use `Ctrl+S` / `⌘S` anytime you want to force a save.

### Title from your first heading

If your document starts with a big `# Title`, that text is also stored as the document title. The browser tab and top bar update to match.

---

## Finding and creating files

Use the **folder icon** (or the home screen) to open the file browser:

- Click folders to move around; use ← to go up  
- Click any `.md` file to open it  
- Type a name at the bottom and press **Create** for a new file  
- The last folder you visited is remembered  

---

## Document info

Click **ⓘ** in the top bar. A panel slides in from the right.

You can edit:

- Title, Author, Status, Project  
- Tags (press Enter or comma to add; × to remove)

**Created** and **Modified** dates update on their own when the file is saved.

---

## AI writing assistant

If I’ve turned this on for you, a **✦** button appears in the bottom-right.

- It can see your whole document plus title, status, and project  
- Selected text is included as extra context  
- Use the **Upload files** (paperclip) button in chat to attach documents or images, or drag files into the chat. Text is extracted in your browser and sent to the configured AI provider with your instructions.
- PDF, Office and OpenDocument files, Markdown/text, HTML, CSV, EPUB, LaTeX, and common images are supported; scanned PDFs and images use English OCR.
- Ask the assistant to use the attachments. When it recommends a concrete document edit, it returns a complete Markdown proposal that you can review and apply to the open document.
- Answers appear as they’re written  
- Review an AI document proposal and choose **Apply changes** or **Dismiss**. Applying updates the open editor without reloading the app.

If you don’t see the button, the assistant isn’t enabled yet — ask me and I’ll set it up.

---

## If another app changes the same file

If something else (for example Obsidian) edits the file you’re writing:

- With no pending typing — the editor quietly reloads  
- If you have unsaved typing in progress — you’ll get a notice: “File updated externally” with a **Reload** button  

Your own autosaves don’t trigger that warning.

---

## Small limitations (so you’re not surprised)

- Images don’t display inside the editor yet (the markdown for them can still be in the file)  
- Checklist syntax needs the space: `- [ ]`  

If something feels broken or confusing, tell me — I’ll fix it or explain.
