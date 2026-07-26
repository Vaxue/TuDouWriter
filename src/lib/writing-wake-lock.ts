import { isIOSPlatform, isTauri } from "@/lib/platform"
import type { NovelTaskIntent } from "@/lib/novel/task-router"

type TauriInvoke = <T>(command: string, args?: Record<string, unknown>) => Promise<T>

export interface WritingWakeLockBindings {
  isTauri: () => boolean
  isIOS: () => boolean
  invoke: TauriInvoke
  warn: (message: string, error: unknown) => void
}

const WAKE_LOCK_ACQUIRE_TIMEOUT_MS = 1500

const WRITING_WAKE_LOCK_INTENTS = new Set<NovelTaskIntent>([
  "write_chapter",
  "continue_chapter",
  "rewrite_chapter",
  "polish_chapter",
])

const defaultBindings: WritingWakeLockBindings = {
  isTauri,
  isIOS: isIOSPlatform,
  invoke: async <T>(command: string, args?: Record<string, unknown>) => {
    const { invoke } = await import("@tauri-apps/api/core")
    return invoke<T>(command, args)
  },
  warn: (message, error) => console.warn(message, error),
}

export function shouldKeepAwakeForWriting(options: {
  novelMode: boolean
  intent?: NovelTaskIntent | null
  planExecuteActive: boolean
}): boolean {
  return options.novelMode
    && !options.planExecuteActive
    && !!options.intent
    && WRITING_WAKE_LOCK_INTENTS.has(options.intent)
}

export async function withWritingWakeLock<T>(
  enabled: boolean,
  operation: () => Promise<T>,
  bindings: WritingWakeLockBindings = defaultBindings,
): Promise<T> {
  // iOS 没有桌面 keepawake 断言，调用这条 Tauri IPC 没有实际作用；
  // 某些 WebView/设备组合下该 IPC 还可能一直不返回，从而卡在模型请求之前。
  if (!enabled || !bindings.isTauri() || bindings.isIOS()) {
    return operation()
  }

  let token: string | null = null
  try {
    const acquire = bindings.invoke<string>("acquire_writing_wake_lock")
    let timeoutId: ReturnType<typeof setTimeout> | undefined
    token = await Promise.race([
      acquire,
      new Promise<null>((resolve) => {
        timeoutId = setTimeout(() => resolve(null), WAKE_LOCK_ACQUIRE_TIMEOUT_MS)
      }),
    ])
    if (timeoutId) clearTimeout(timeoutId)
    if (!token) {
      bindings.warn("[writing-wake-lock] 启用超时，继续执行正文生成", new Error("wake lock acquire timeout"))
      // IPC 如果稍后才返回，立即释放迟到的 token，避免桌面端锁泄漏。
      void acquire.then((lateToken) => bindings.invoke<void>("release_writing_wake_lock", { token: lateToken })).catch(() => {})
    }
  } catch (error) {
    bindings.warn("[writing-wake-lock] 启用失败，继续执行正文生成", error)
  }

  try {
    return await operation()
  } finally {
    if (token) {
      try {
        await bindings.invoke<void>("release_writing_wake_lock", { token })
      } catch (error) {
        bindings.warn("[writing-wake-lock] 释放失败，将在应用退出时清理", error)
      }
    }
  }
}
