export function stripLegacyBackupKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripLegacyBackupKeys)
  if (!value || typeof value !== 'object') return value
  const copy = { ...(value as Record<string, unknown>) }
  delete copy.clientPortalIds
  for (const [key, nested] of Object.entries(copy))
    copy[key] = stripLegacyBackupKeys(nested)
  return copy
}
