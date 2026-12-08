import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Onest: a screen font with open, even letters that read well from the back of a classroom.
// Bundled (Cyrillic with the Kazakh letters ә ғ қ ң ө ұ ү һ і), so it works without internet access
import '@fontsource-variable/onest'
import './styles/global.css'
import App from './App.jsx'

// Hand emulation for development and automated tests (no camera needed)
if (import.meta.env.DEV) import('./hand/devHand.js')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
