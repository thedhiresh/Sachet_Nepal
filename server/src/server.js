require('dotenv').config({ path: require('node:path').resolve(__dirname, '../../.env') })

const http = require('node:http')
const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const rateLimit = require('express-rate-limit')
const mongoose = require('mongoose')
const { Server } = require('socket.io')
const apiRoutes = require('./routes/api')

const app = express()
const server = http.createServer(app)
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
const io = new Server(server, {
  cors: { origin: allowedOrigins, methods: ['GET', 'POST'] },
})
const port = Number(process.env.PORT || 5000)

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be set to at least 32 characters')
}

app.set('io', io)
app.disable('x-powered-by')
app.use(helmet())
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
    return callback(new Error('Origin is not allowed by CORS'))
  },
}))
app.use(express.json({ limit: '32kb' }))
app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
}))

app.get('/api/health', (request, response) => {
  const connected = mongoose.connection.readyState === 1
  response.status(connected ? 200 : 503).json({
    status: connected ? 'ok' : 'database-unavailable',
    database: mongoose.connection.readyState,
  })
})
app.use('/api', (request, response, next) => {
  if (mongoose.connection.readyState !== 1) {
    return response.status(503).json({
      error: 'Database is unavailable. Ensure MongoDB is running and MONGODB_URI is correct.',
    })
  }
  next()
})
app.use('/api', apiRoutes)
app.use((request, response) => response.status(404).json({ error: 'Route not found' }))
app.use((error, request, response, next) => {
  if (response.headersSent) return next(error)
  console.error(error)
  const status = error.code === 11000
    ? 409
    : error.name === 'ValidationError' || error.name === 'CastError'
      ? 400
      : Number.isInteger(error.status) && error.status >= 400 && error.status < 600
        ? error.status
        : 500
  response.status(status).json({
    error: status === 500 ? 'An unexpected server error occurred' : error.code === 11000 ? 'A record with these details already exists' : error.message,
  })
})

io.on('connection', (socket) => {
  socket.on('join-region', (slug) => {
    if (slug === 'rapti' || slug === 'koshi') socket.join(slug)
  })
})

server.listen(port, () => {
  console.log(`Sachet Nepal API listening on http://localhost:${port}`)
})

mongoose.connect(process.env.MONGODB_URI || '')
  .then(() => console.log('Connected to MongoDB'))
  .catch((error) => console.error(`MongoDB connection failed: ${error.message}`))

async function shutdown(signal) {
  console.log(`${signal} received; closing Sachet Nepal API`)
  io.close()
  await mongoose.disconnect()
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(1), 10000).unref()
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
