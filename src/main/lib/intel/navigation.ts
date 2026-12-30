// A window keeps access to the preload functions when it navigates, so never
// let page content take a window somewhere else or open a new one.
import { app } from 'electron'

app.on('web-contents-created', (_, contents) => {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-navigate', (event) => {
    // Reloading the current page (F5) is fine
    if (event.url !== contents.getURL()) {
      event.preventDefault()
    }
  })
})
