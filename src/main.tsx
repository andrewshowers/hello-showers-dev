import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App.tsx'
// The site's font, served with the site (not from a font service).
import '@fontsource-variable/jetbrains-mono'
import './index.css'

// The entry point: find <div id="root"> in index.html and render the app into it.
// BrowserRouter keeps the page in sync with the URL in the address bar.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
