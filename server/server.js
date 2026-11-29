require('dotenv').config()
const express = require('express')
const cors = require('cors')
const mongoose = require('mongoose')

const app = express()
const port = process.env.PORT || 5000

app.use(cors())
app.use(express.json())

const siteSchema = new mongoose.Schema({
  name: String,
  district: String,
  level: String,
  score: Number,
  x: Number,
  y: Number,
  rainfall: Number,
  moisture: Number,
  vibration: Number,
})

const reportSchema = new mongoose.Schema({
  location: String,
  hazardType: String,
  details: String,
  status: { type: String, default: 'unverified' },
  createdAt: { type: Date, default: Date.now },
})

const Site = mongoose.models.Site || mongoose.model('Site', siteSchema)
const Report = mongoose.models.Report || mongoose.model('Report', reportSchema)

const seedSites = [
  { id: 1, name: 'Sindhupalchok', district: 'Sindhupalchok', level: 'High', score: 78, x: 58, y: 39, rainfall: 86, moisture: 72, vibration: 64 },
  { id: 2, name: 'Dhunche', district: 'Rasuwa', level: 'Moderate', score: 54, x: 48, y: 28, rainfall: 58, moisture: 61, vibration: 42 },
  { id: 3, name: 'Melamchi', district: 'Sindhupalchok', level: 'Moderate', score: 49, x: 64, y: 44, rainfall: 52, moisture: 48, vibration: 46 },
  { id: 4, name: 'Manang', district: 'Manang', level: 'Low', score: 24, x: 42, y: 33, rainfall: 28, moisture: 35, vibration: 21 },
  { id: 5, name: 'Jumla', district: 'Jumla', level: 'Low', score: 18, x: 26, y: 36, rainfall: 19, moisture: 28, vibration: 16 },
]

let mongoConnected = false

async function connectDatabase() {
  if (!process.env.MONGODB_URI) return
  try {
    await mongoose.connect(process.env.MONGODB_URI)
    mongoConnected = true
  } catch (error) {
    console.warn(`MongoDB unavailable: ${error.message}`)
  }
}

app.get('/api/health', (request, response) => {
  response.json({ status: 'ok', database: mongoConnected ? 'mongodb' : 'memory' })
})

app.get('/api/sites', async (request, response) => {
  if (mongoConnected) {
    const sites = await Site.find().lean()
    if (sites.length) return response.json(sites)
  }
  response.json(seedSites)
})

app.post('/api/sites/:id/demo', async (request, response) => {
  const siteId = Number(request.params.id)
  const site = seedSites.find((item) => item.id === siteId)
  if (!site) return response.status(404).json({ error: 'Site not found' })
  const levels = ['Low', 'Moderate', 'High']
  const nextLevel = levels[(levels.indexOf(site.level) + 1) % levels.length]
  const nextScore = nextLevel === 'High' ? 78 : nextLevel === 'Moderate' ? 54 : 24
  Object.assign(site, { level: nextLevel, score: nextScore })
  response.json(site)
})

app.post('/api/reports', async (request, response) => {
  const { location, hazardType, details } = request.body
  if (!location || !hazardType || !details) {
    return response.status(400).json({ error: 'Location, hazard type, and details are required' })
  }
  if (mongoConnected) {
    const report = await Report.create({ location, hazardType, details })
    return response.status(201).json(report)
  }
  response.status(201).json({
    id: Date.now().toString(),
    location,
    hazardType,
    details,
    status: 'unverified',
    createdAt: new Date(),
  })
})

connectDatabase().finally(() => {
  app.listen(port, () => {
    console.log(`Sachet Nepal API listening on http://localhost:${port}`)
  })
})
