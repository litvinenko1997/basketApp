export interface Removal {
  kind: 'client' | 'order' | 'return' | 'summary' | 'statement' | 'product'
  id: string
}
