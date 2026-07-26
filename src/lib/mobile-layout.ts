import { useEffect, useState } from "react"

export const MOBILE_LAYOUT_QUERY = "(max-width: 767px)"

export function isMobileLayout(): boolean {
  return typeof window !== "undefined" && window.matchMedia(MOBILE_LAYOUT_QUERY).matches
}

export function useMobileLayout(): boolean {
  const [mobile, setMobile] = useState(isMobileLayout)

  useEffect(() => {
    const media = window.matchMedia(MOBILE_LAYOUT_QUERY)
    const update = () => setMobile(media.matches)
    update()
    media.addEventListener("change", update)
    return () => media.removeEventListener("change", update)
  }, [])

  return mobile
}
