import React from 'react'
import ReactDOM from 'react-dom/client'
import { errorMessage } from '@videocontrol/video-core'
import { App } from '@/App'
import { loadFrameImage } from '@/lib/frame'
import '@/index.css'

const root = ReactDOM.createRoot(document.getElementById('root')!)

// The app starts only with the photo, so that no picture is ever without it
loadFrameImage().then(
  () =>
    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    ),
  (error: unknown) =>
    root.render(
      <p
        role="alert"
        className="h-screen bg-black p-8 font-mono text-sm text-red-300"
      >
        {errorMessage(error)}
      </p>
    )
)
