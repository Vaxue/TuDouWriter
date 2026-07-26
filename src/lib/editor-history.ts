import { createDirectory, deleteFile, fileExists, readFile, writeFileAtomic } from "@/commands/fs"
import { normalizePath } from "@/lib/path-utils"

export type EditorHistoryReason = "autosave" | "ai-polish" | "ai-rewrite" | "de-ai" | "manual"

export interface EditorHistoryVersion {
  id: string
  path: string
  createdAt: number
  reason: EditorHistoryReason
  content: string
}

interface HistoryIndexEntry extends Omit<EditorHistoryVersion, "content"> { file: string }

const MAX_VERSIONS = 30

function stablePathKey(path: string): string {
  let hash = 2166136261
  for (const char of normalizePath(path)) {
    hash ^= char.charCodeAt(0)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

function historyDir(projectPath: string, chapterPath: string): string {
  return `${normalizePath(projectPath).replace(/\/$/, "")}/.qmai/editor-history/${stablePathKey(chapterPath)}`
}

async function readIndex(dir: string): Promise<HistoryIndexEntry[]> {
  const path = `${dir}/index.json`
  if (!(await fileExists(path))) return []
  try {
    const value = JSON.parse(await readFile(path))
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

export async function createEditorHistoryVersion(input: {
  projectPath: string
  chapterPath: string
  content: string
  reason: EditorHistoryReason
}): Promise<EditorHistoryVersion> {
  const dir = historyDir(input.projectPath, input.chapterPath)
  await createDirectory(dir)
  const createdAt = Date.now()
  const id = `${createdAt}-${Math.random().toString(36).slice(2, 8)}`
  const file = `${id}.json`
  const version: EditorHistoryVersion = {
    id,
    path: normalizePath(input.chapterPath),
    createdAt,
    reason: input.reason,
    content: input.content,
  }
  await writeFileAtomic(`${dir}/${file}`, JSON.stringify(version))
  const existing = await readIndex(dir)
  const next: HistoryIndexEntry[] = [{ id, path: version.path, createdAt, reason: input.reason, file }, ...existing]
  const retained = next.slice(0, MAX_VERSIONS)
  await writeFileAtomic(`${dir}/index.json`, JSON.stringify(retained))
  await Promise.all(next.slice(MAX_VERSIONS).map((entry) => deleteFile(`${dir}/${entry.file}`).catch(() => undefined)))
  return version
}

export async function listEditorHistoryVersions(projectPath: string, chapterPath: string): Promise<EditorHistoryVersion[]> {
  const dir = historyDir(projectPath, chapterPath)
  const entries = await readIndex(dir)
  const versions = await Promise.all(entries.map(async (entry) => {
    try {
      return JSON.parse(await readFile(`${dir}/${entry.file}`)) as EditorHistoryVersion
    } catch {
      return null
    }
  }))
  return versions.filter((version): version is EditorHistoryVersion => version !== null)
}
