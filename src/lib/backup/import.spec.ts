// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"

const { invokeMock, listenMock, unlistenMock, openMock, iosPlatformMock, iosProjectsDirMock } = vi.hoisted(() => ({
  invokeMock: vi.fn(),
  listenMock: vi.fn(),
  unlistenMock: vi.fn(),
  openMock: vi.fn(),
  iosPlatformMock: vi.fn(() => false),
  iosProjectsDirMock: vi.fn(),
}))

vi.mock("@tauri-apps/api/core", () => ({ invoke: invokeMock }))
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: openMock }))
vi.mock("@tauri-apps/api/event", () => ({ listen: listenMock }))
vi.mock("@/commands/fs", () => ({ getIOSProjectsDir: iosProjectsDirMock }))
vi.mock("@/lib/platform", () => ({ isIOSPlatform: iosPlatformMock }))
vi.mock("@/lib/project-identity", () => ({ loadRegistry: vi.fn(async () => ({})), upsertProjectInfo: vi.fn() }))
vi.mock("@/lib/project-refresh", () => ({ refreshProjectState: vi.fn() }))
vi.mock("@/stores/wiki-store", () => ({
  useWikiStore: { getState: () => ({ project: null }) },
}))

import { importBackup, selectBackupFile } from "./import"

const preview = {
  backupVersion: 2,
  contents: { globalConfig: true, uiPreferences: true, credentials: false },
  projects: [],
}

function importResult(replaceLocalStorage: boolean) {
  return {
    success: true,
    appState: null,
    localStorageData: { "qmai-new-layout": "wide" },
    replaceLocalStorage,
    projects: [],
    warnings: [],
    error: null,
  }
}

describe("V2 备份导入适配", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    listenMock.mockResolvedValue(unlistenMock)
    openMock.mockReset()
    iosPlatformMock.mockReturnValue(false)
    iosProjectsDirMock.mockResolvedValue("/app/Documents/TuDouWriter/Novels")
  })

  it("部分界面偏好采用合并恢复并保留当前键", async () => {
    localStorage.setItem("qmai-existing-layout", "compact")
    invokeMock.mockImplementation((command: string) => {
      if (command === "read_backup_manifest") return Promise.resolve(preview)
      if (command === "import_backup") return Promise.resolve(importResult(false))
      throw new Error(`unexpected command: ${command}`)
    })

    await importBackup("full", undefined, undefined, "C:/backup/partial.zip")

    expect(localStorage.getItem("qmai-existing-layout")).toBe("compact")
    expect(localStorage.getItem("qmai-new-layout")).toBe("wide")
  })

  it("完整或 V1 界面偏好仍清除旧键后恢复", async () => {
    localStorage.setItem("qmai-existing-layout", "compact")
    localStorage.setItem("unrelated", "keep")
    invokeMock.mockImplementation((command: string) => {
      if (command === "read_backup_manifest") return Promise.resolve(preview)
      if (command === "import_backup") return Promise.resolve(importResult(true))
      throw new Error(`unexpected command: ${command}`)
    })

    await importBackup("full", undefined, undefined, "C:/backup/full.zip")

    expect(localStorage.getItem("qmai-existing-layout")).toBeNull()
    expect(localStorage.getItem("qmai-new-layout")).toBe("wide")
    expect(localStorage.getItem("unrelated")).toBe("keep")
  })

  it("仅导入全局配置时不检查项目路径", async () => {
    invokeMock.mockImplementation((command: string) => {
      if (command === "read_backup_manifest") throw new Error("不应读取项目路径")
      if (command === "import_backup") return Promise.resolve(importResult(false))
      throw new Error(`unexpected command: ${command}`)
    })

    const result = await importBackup("global-only", undefined, undefined, "C:/backup/global.zip")

    expect(result.success).toBe(true)
    expect(invokeMock).not.toHaveBeenCalledWith("read_backup_manifest", expect.anything())
  })

  it("在文件 App 中选择备份时复制到应用沙盒", async () => {
    openMock.mockResolvedValue("/app/tmp/backup.zip")

    await expect(selectBackupFile()).resolves.toBe("/app/tmp/backup.zip")
    expect(openMock).toHaveBeenCalledWith(expect.objectContaining({
      fileAccessMode: "copy",
      multiple: false,
    }))
  })

  it("在 iOS 上把备份项目统一恢复到 Novels 目录", async () => {
    iosPlatformMock.mockReturnValue(true)
    const iosPreview = {
      ...preview,
      projects: [
        {
          id: "p1",
          name: "我的小说",
          path: "C:\\Users\\me\\Novel\\我的小说",
          pathAccessible: false,
          sections: ["content"],
        },
        {
          id: "p2",
          name: "第二本",
          path: "/Users/me/Second",
          pathAccessible: true,
          sections: ["content"],
        },
      ],
    }
    invokeMock.mockImplementation((command: string) => {
      if (command === "read_backup_manifest") return Promise.resolve(iosPreview)
      if (command === "import_backup") return Promise.resolve({
        ...importResult(false),
        projects: [
          { id: "p1", path: "/app/Documents/TuDouWriter/Novels/我的小说", name: "我的小说", success: true, error: null },
          { id: "p2", path: "/app/Documents/TuDouWriter/Novels/Second", name: "第二本", success: true, error: null },
        ],
      })
      throw new Error(`unexpected command: ${command}`)
    })

    await importBackup("full", undefined, undefined, "/app/tmp/backup.zip")

    expect(invokeMock).toHaveBeenCalledWith("import_backup", expect.objectContaining({
      params: expect.objectContaining({
        projectPathOverrides: {
          p1: "/app/Documents/TuDouWriter/Novels/我的小说",
          p2: "/app/Documents/TuDouWriter/Novels/Second",
        },
      }),
    }))
    expect(iosProjectsDirMock).toHaveBeenCalledOnce()
  })
})
