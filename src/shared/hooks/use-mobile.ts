import * as React from "react"

const MOBILE_BREAKPOINT = 768

const isMobileViewport = () => window.innerWidth < MOBILE_BREAKPOINT

function subscribeToViewport(onChange: () => void) {
  if (typeof window.matchMedia !== "function") return () => {}

  const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
  mql.addEventListener("change", onChange)
  return () => mql.removeEventListener("change", onChange)
}

export function useIsMobile() {
  return React.useSyncExternalStore(
    subscribeToViewport,
    isMobileViewport,
    () => false
  )
}
