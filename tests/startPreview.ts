import { preview } from 'vite'
export default async function startPreview() {
  if (process.env.BASKET_URL) return
  const server = await preview({
    configFile: false,
    preview: { host: '127.0.0.1', port: 4287, strictPort: true },
  })
  return () => server.close()
}
