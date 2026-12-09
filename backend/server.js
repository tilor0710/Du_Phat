import { pathToFileURL } from 'node:url'
import { createApp } from './app.js'
import { openDatabase } from './database.js'

export const startServer = ({ port = Number(process.env.PORT || 3001) } = {}) => {
  const db = openDatabase()
  const server = createApp(db).listen(port, '127.0.0.1', () => {
    console.log(`Order API listening on http://localhost:${server.address().port}`)
  })

  const shutdown = () => {
    server.close(() => {
      db.close()
      process.exit(0)
    })
  }
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
  return { server, db }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer()
}
