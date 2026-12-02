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
const isVercel = process.env.VERCEL === '1'
const allowedOrigins = [
  ...(process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((origin) => origin.trim()),
  ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
]
const io = isVercel ? null : new Server(server, {
  cors: { origin: allowedOrigins, methods: ['GET', 'POST'] },
})
const port = Number(process.env.PORT || 5000)
let mongoConnectionPromise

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

async function connectDatabase() {
  if (mongoose.connection.readyState === 1) return
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not configured')

  if (!mongoConnectionPromise || mongoose.connection.readyState === 0 || mongoose.connection.readyState === 3) {
    mongoConnectionPromise = mongoose.connect(process.env.MONGODB_URI)
      .catch((error) => {
        mongoConnectionPromise = null
        throw error
      })
  }

  await mongoConnectionPromise
  if (mongoose.connection.readyState !== 1) {
    mongoConnectionPromise = null
    throw new Error('MongoDB disconnected during connection')
  }
}

app.get('/api/health', async (request, response) => {
  try {
    await connectDatabase()
    response.json({ status: 'ok', database: mongoose.connection.readyState })
  } catch (error) {
    console.error(`MongoDB connection failed: ${error.message}`)
    response.status(503).json({
      status: 'database-unavailable',
      database: mongoose.connection.readyState,
    })
  }
})
app.use('/api', async (request, response, next) => {
  try {
    await connectDatabase()
    next()
  } catch (error) {
    console.error(`MongoDB connection failed: ${error.message}`)
    response.status(503).json({
      error: 'Database is unavailable. Ensure MONGODB_URI is correct and network access is allowed.',
    })
  }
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

if (io) {
  io.on('connection', (socket) => {
    socket.on('join-region', (slug) => {
      if (slug === 'rapti' || slug === 'koshi') socket.join(slug)
    })
  })
}

if (require.main === module) {
  connectDatabase()
    .then(() => console.log('Connected to MongoDB'))
    .catch((error) => console.error(`MongoDB connection failed: ${error.message}`))

  server.listen(port, () => {
    console.log(`Sachet Nepal API listening on http://localhost:${port}`)
  })
}

async function shutdown(signal) {
  console.log(`${signal} received; closing Sachet Nepal API`)
  if (io) io.close()
  await mongoose.disconnect()
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(1), 10000).unref()
}

if (require.main === module) {
  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))
}

module.exports = app
