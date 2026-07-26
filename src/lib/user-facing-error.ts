export type ErrorCategory =
  | "network"
  | "auth"
  | "model"
  | "rate-limit"
  | "context-length"
  | "timeout"
  | "file-permission"
  | "file-missing"
  | "backup"
  | "unknown"

export interface UserFacingError {
  category: ErrorCategory
  title: string
  message: string
  retryable: boolean
  technicalDetail: string
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === "string") return error
  try { return JSON.stringify(error) } catch { return String(error) }
}

export function toUserFacingError(error: unknown, context?: "ai" | "backup" | "file"): UserFacingError {
  const technicalDetail = errorText(error).trim() || "未知错误"
  const text = technicalDetail.toLowerCase()
  const result = (category: ErrorCategory, title: string, message: string, retryable: boolean): UserFacingError => ({
    category, title, message, retryable, technicalDetail,
  })

  if (/aborterror|aborted|已取消|cancelled/.test(text)) return result("timeout", "任务已取消", "操作已取消，内容未被覆盖。", true)
  if (/timeout|timed out|超时/.test(text)) return result("timeout", "请求超时", "网络或模型响应较慢，请重试。", true)
  if (/\b401\b|unauthorized|invalid api.?key|authentication/.test(text)) return result("auth", "AI 鉴权失败", "请在设置中检查 API Key。", false)
  if (/\b403\b|forbidden|access denied/.test(text)) return result("auth", "AI 服务拒绝访问", "请检查 API Key 权限、账户余额或服务区域限制。", false)
  if (/\b429\b|rate.?limit|too many requests/.test(text)) return result("rate-limit", "请求过于频繁", "AI 服务正在限流，请稍后重试。", true)
  if (/context.{0,20}(length|window)|maximum context|token.{0,12}(limit|exceed)|input.{0,12}too long/.test(text)) return result("context-length", "内容过长", "请缩短选中文字或拆分任务后重试。", false)
  if (/model.{0,30}(not found|不存在)|\b404\b.{0,30}model/.test(text)) return result("model", "模型不可用", "请在设置中选择服务商支持的模型。", false)
  if (/error decoding response body|network|fetch|connection|dns|socket|tls|certificate/.test(text)) return result("network", "网络响应异常", "已生成的内容会保留；如果任务未完成，请检查网络后重试。", true)
  if (/permission denied|operation not permitted|os error 13/.test(text)) return result("file-permission", "没有文件权限", "请重新选择应用可访问的位置后重试。", false)
  if (/no such file|os error 2|not found|不存在/.test(text)) return result("file-missing", context === "backup" ? "备份文件不存在" : "文件不存在", context === "backup" ? "请重新选择备份文件，或确认文件仍在“文件”App 中。" : "文件可能已移动或删除，请返回书架后重新打开。", false)
  if (context === "backup" || /backup|备份|manifest/.test(text)) return result("backup", "备份操作失败", "请确认备份文件完整且保存位置可用。", true)
  return result("unknown", context === "ai" ? "AI 任务失败" : "操作失败", technicalDetail, true)
}

export function formatUserFacingError(error: unknown, context?: "ai" | "backup" | "file"): string {
  const parsed = toUserFacingError(error, context)
  return `${parsed.title}：${parsed.message}`
}
