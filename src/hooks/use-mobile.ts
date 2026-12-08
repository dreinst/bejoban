import * as React from "react"

const MOBILE_BREAKPOINT = 768
const kueri = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`

function langganan(ubah: () => void) {
  const mql = window.matchMedia(kueri)
  mql.addEventListener("change", ubah)
  return () => mql.removeEventListener("change", ubah)
}

/** true kalau layar lebih sempit dari 768 px. Di server selalu false. */
export function useIsMobile() {
  return React.useSyncExternalStore(
    langganan,
    () => window.matchMedia(kueri).matches,
    () => false
  )
}
