import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'

// Fonts are bundled with the app (not loaded from Google), so they work offline.
// Import the full packages, not just "latin": the peso sign lives in the latin-ext
// part, and the browser only downloads the parts it actually needs.
import '@fontsource-variable/manrope'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'

import './index.css'
import App from './App'
import { ensureActiveBusiness, requestPersistentStorage } from './db'

// Ask the browser not to clear our data when storage runs low.
void requestPersistentStorage()
// A brand new install has no business yet, so make the first one.
void ensureActiveBusiness()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
