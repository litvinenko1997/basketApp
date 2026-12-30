export function parseClientSession(session: string) {
  if (!session.startsWith('user:')) return null
  const parts = session.slice('user:'.length).split(':')
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null
  try {
    return {
      clientId: decodeURIComponent(parts[0]),
      sessionId: decodeURIComponent(parts[1]),
    }
  } catch {
    return null
  }
}
