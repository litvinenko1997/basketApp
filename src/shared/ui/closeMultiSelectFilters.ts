export function closeMultiSelectFilters(panel: HTMLElement | null) {
  panel?.querySelectorAll<HTMLDetailsElement>('.multiSelectFilter[open]').forEach((filter) => {
    filter.open = false
  })
}
