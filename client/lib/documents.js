import { readFile, writeFile } from 'fs/promises'
import matter from 'gray-matter'

/** Ensure required frontmatter fields exist; fills defaults if missing. */
export function ensureFrontmatter(data) {
  const now = new Date().toISOString()
  if (!data.title) data.title = 'Untitled'
  if (!data.created) data.created = now
  // modified is always refreshed on write, but seed it on first read if absent
  if (!data.modified) data.modified = now
  return data
}

/** Read a .md file and return { frontmatter, body, hadAllFields }. */
export async function readDocument(filePath) {
  const raw = await readFile(filePath, 'utf8')
  const { data, content } = matter(raw)
  const hadAllFields = !!(data.title && data.created && data.modified)
  const frontmatter = ensureFrontmatter({ ...data })
  return { frontmatter, body: content, hadAllFields }
}

/** Serialize and write { frontmatter, body } back to disk. */
export async function writeDocument(filePath, frontmatter, body) {
  const output = matter.stringify(body, frontmatter)
  await writeFile(filePath, output, 'utf8')
}
