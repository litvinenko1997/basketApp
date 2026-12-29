import type { CSSProperties } from 'react'

export function searchablePickerMenuStyle(
  bounds: DOMRect,
  viewportWidth: number,
  viewportHeight: number,
): CSSProperties {
  const margin = 12
  const width = Math.min(bounds.width, viewportWidth - margin * 2)
  const left = Math.max(margin, Math.min(bounds.left, viewportWidth - width - margin))
  const preferredHeight = Math.min(420, viewportHeight * 0.58)
  const below = viewportHeight - bounds.bottom - margin - 5
  const above = bounds.top - margin - 5
  const openAbove = below < preferredHeight && above > below
  const maxHeight = Math.max(100, Math.min(preferredHeight, openAbove ? above : below))
  return {
    left,
    top: openAbove ? bounds.top - maxHeight - 5 : bounds.bottom + 5,
    width,
    maxHeight,
  }
}
