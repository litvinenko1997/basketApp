import { createRoot } from 'react-dom/client'
import { App } from '@/app/App'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import './app/styles.css'
import './app/responsive.css'
import './app/sales.css'
import './app/compact.css'
createRoot(document.getElementById('root')!).render(<App />)
