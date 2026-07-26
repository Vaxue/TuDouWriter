import { describe, expect, it } from "vitest"
import { toUserFacingError } from "./user-facing-error"

describe("toUserFacingError", () => {
  it("classifies malformed streaming compression as a retryable network error", () => {
    expect(toUserFacingError("error decoding response body", "ai")).toMatchObject({ category: "network", retryable: true })
  })

  it("turns iOS missing backup paths into a useful message", () => {
    expect(toUserFacingError("No such file or directory (os error 2)", "backup")).toMatchObject({ category: "file-missing", title: "备份文件不存在" })
  })

  it("classifies rate limits", () => {
    expect(toUserFacingError("HTTP 429 too many requests", "ai")).toMatchObject({ category: "rate-limit", retryable: true })
  })
})
