const express = require('express')
const bcrypt = require('bcryptjs')
const { z } = require('zod')
const mongoose = require('mongoose')
const {
  User, Place, Region, Device, Reading, Alert, Review,
  ContactMessage, Subscription, Settings,
} = require('../models')
const { authenticate, requireAdmin, signAccessToken } = require('../middleware/auth')
const { DEFAULT_THRESHOLDS, classifyZone } = require('../services/zoneService')
const { getWeather } = require('../services/weatherService')
const { dispatchZoneAlert } = require('../services/notifications')

const router = express.Router()
const authLimit = require('express-rate-limit').rateLimit
const authLimiter = authLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false })
const admin = [authenticate, requireAdmin]

function validate(schema, value) {
  const result = schema.safeParse(value)
  return result.success ? result.data : null
}

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(10).max(128),
})
const loginSchema = z.object({ email: z.string().trim().email(), password: z.string().min(1).max(128) })
const readingSchema = z.object({
  deviceId: z.string().trim().min(2).max(80),
  distanceCm: z.number().finite().min(0).max(10000),
  flow: z.number().finite().min(0).max(10000).optional(),
  timestamp: z.coerce.date().optional(),
})
const regionNames = ['rapti', 'koshi']

async function getRegion(slug) {
  if (!regionNames.includes(slug)) return null
  return Region.findOne({ slug })
}

async function getThresholds() {
  const settings = await Settings.findOne({ key: 'global' }).lean()
  return settings?.thresholds || DEFAULT_THRESHOLDS
}

router.post('/auth/register', authLimiter, async (request, response) => {
  const input = validate(registerSchema, request.body)
  if (!input) return response.status(400).json({ error: 'Provide a valid name, email, and password of at least 10 characters' })
  const email = input.email.toLowerCase()
  if (await User.exists({ email })) return response.status(409).json({ error: 'An account with this email already exists' })
  const passwordHash = await bcrypt.hash(input.password, 12)
  const user = await User.create({ name: input.name, email, passwordHash })
  response.status(201).json({
    accessToken: signAccessToken(user),
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  })
})

router.post('/auth/login', authLimiter, async (request, response) => {
  const input = validate(loginSchema, request.body)
  if (!input) return response.status(400).json({ error: 'Provide a valid email and password' })
  const user = await User.findOne({ email: input.email.toLowerCase() }).select('+passwordHash')
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    return response.status(401).json({ error: 'Email or password is incorrect' })
  }
  response.json({
    accessToken: signAccessToken(user),
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  })
})

router.get('/auth/me', authenticate, (request, response) => {
  response.json({ user: { id: request.user.id, name: request.user.name, email: request.user.email, role: request.user.role } })
})

router.post('/readings', async (request, response, next) => {
  const input = validate(readingSchema, request.body)
  if (!input) return response.status(400).json({ error: 'Reading must include a valid deviceId and distanceCm' })
  const suppliedKey = request.get('x-device-api-key') || ''
  if (!suppliedKey) return response.status(401).json({ error: 'Device API key required in X-Device-Api-Key header' })
  const device = await Device.findOne({ deviceId: input.deviceId }).select('+apiKeyHash')
  if (!device || !(await bcrypt.compare(suppliedKey, device.apiKeyHash))) {
    return response.status(401).json({ error: 'Invalid device credentials' })
  }

  const region = await Region.findById(device.regionId)
  if (!region) return response.status(409).json({ error: 'Device has no configured region' })
  if (region.demo) return response.status(409).json({ error: 'Live readings are disabled for demo regions' })
  const previous = await Reading.findOne({ deviceId: input.deviceId }).sort({ timestamp: -1 }).lean()
  const thresholds = await getThresholds()
  const zone = classifyZone(input.distanceCm, previous?.zone || 'SAFE', thresholds)
  const timestamp = input.timestamp || new Date()
  const reading = await Reading.create({
    deviceId: input.deviceId,
    distanceCm: input.distanceCm,
    flow: input.flow,
    zone,
    timestamp,
  })
  device.lastSeen = timestamp
  await device.save()

  if (previous?.zone !== zone) {
    const alert = await Alert.create({
      regionId: region.id,
      deviceId: input.deviceId,
      fromZone: previous?.zone,
      toZone: zone,
      distanceCm: input.distanceCm,
      timestamp,
    })
    const io = request.app.get('io')
    const event = { region: region.slug, reading, alert }
    if (io) {
      io.to(region.slug).emit('reading', event)
      io.to(region.slug).emit('zone-change', event)
    }
    if (zone !== 'SAFE') {
      const subscriptions = await Subscription.find({ region: region.slug, active: true }).lean()
      try {
        await dispatchZoneAlert(alert, subscriptions)
      } catch (error) {
        request.log?.error(error)
        next(error)
        return
      }
    }
  } else {
    const io = request.app.get('io')
    if (io) io.to(region.slug).emit('reading', { region: region.slug, reading })
  }
  response.status(201).json({ reading })
})

router.get('/regions/:id/status', async (request, response) => {
  const region = await getRegion(request.params.id.toLowerCase())
  if (!region) return response.status(404).json({ error: 'Region not found' })
  const [device, reading, thresholds] = await Promise.all([
    Device.findOne({ regionId: region.id }).sort({ lastSeen: -1 }).lean(),
    Reading.findOne({ deviceId: { $in: await Device.find({ regionId: region.id }).distinct('deviceId') } }).sort({ timestamp: -1 }).lean(),
    getThresholds(),
  ])
  const isOnline = Boolean(device?.lastSeen && Date.now() - new Date(device.lastSeen).getTime() < 5 * 60 * 1000)
  if (region.demo) {
    return response.json({
      region: { name: region.name, slug: region.slug, demo: true },
      status: { zone: 'ALERT', distanceCm: 27, timestamp: new Date().toISOString(), deviceOnline: false, deviceId: 'KOSHI-DEMO' },
      thresholds,
    })
  }
  response.json({
    region: { name: region.name, slug: region.slug, demo: false },
    status: {
      zone: reading?.zone || null,
      distanceCm: reading?.distanceCm ?? null,
      flow: reading?.flow ?? null,
      timestamp: reading?.timestamp || device?.lastSeen || null,
      deviceOnline: isOnline,
      deviceId: device?.deviceId || null,
      signal: device?.signal ?? null,
      battery: device?.battery ?? null,
    },
    thresholds,
  })
})

router.get('/regions/:id/readings', async (request, response) => {
  const region = await getRegion(request.params.id.toLowerCase())
  if (!region) return response.status(404).json({ error: 'Region not found' })
  const range = request.query.range === '7d' ? '7d' : request.query.range === '24h' || !request.query.range ? '24h' : null
  if (!range) return response.status(400).json({ error: 'range must be 24h or 7d' })
  if (region.demo) return response.json({ range, demo: true, readings: [] })
  const since = new Date(Date.now() - (range === '7d' ? 7 : 1) * 24 * 60 * 60 * 1000)
  const deviceIds = await Device.find({ regionId: region.id }).distinct('deviceId')
  const readings = await Reading.find({ deviceId: { $in: deviceIds }, timestamp: { $gte: since } })
    .sort({ timestamp: 1 }).limit(5000).lean()
  response.json({ range, demo: false, readings })
})

router.get('/regions/:id/alerts', async (request, response) => {
  const region = await getRegion(request.params.id.toLowerCase())
  if (!region) return response.status(404).json({ error: 'Region not found' })
  const alerts = await Alert.find({ regionId: region.id }).sort({ timestamp: -1 }).limit(100).lean()
  response.json({ alerts })
})

router.get('/regions/:id/weather', async (request, response) => {
  const region = await getRegion(request.params.id.toLowerCase())
  if (!region) return response.status(404).json({ error: 'Region not found' })
  try {
    response.json(await getWeather(region))
  } catch (error) {
    response.status(502).json({ error: 'Current weather and AQI are temporarily unavailable', detail: error.message })
  }
})

router.get('/places', async (request, response) => {
  const filter = {}
  if (request.query.region && regionNames.includes(request.query.region)) filter.region = request.query.region
  if (request.query.category) filter.category = request.query.category
  response.json({ places: await Place.find(filter).sort({ category: 1, name: 1 }).lean() })
})

const placeSchema = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.enum(['Petrol pumps', 'Police stations', 'Hotels', 'Volunteer groups']),
  address: z.string().trim().min(3).max(250),
  phone: z.string().trim().max(40).optional().default(''),
  region: z.enum(['rapti', 'koshi']),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
})

router.post('/places', admin, async (request, response) => {
  const input = validate(placeSchema, request.body)
  if (!input) return response.status(400).json({ error: 'Place details are invalid' })
  response.status(201).json({ place: await Place.create(input) })
})

router.put('/places/:id', admin, async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.id)) return response.status(400).json({ error: 'Invalid place id' })
  const input = validate(placeSchema, request.body)
  if (!input) return response.status(400).json({ error: 'Place details are invalid' })
  const place = await Place.findByIdAndUpdate(request.params.id, input, { new: true, runValidators: true })
  if (!place) return response.status(404).json({ error: 'Place not found' })
  response.json({ place })
})

router.delete('/places/:id', admin, async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.id)) return response.status(400).json({ error: 'Invalid place id' })
  const place = await Place.findByIdAndDelete(request.params.id)
  if (!place) return response.status(404).json({ error: 'Place not found' })
  response.status(204).end()
})

router.get('/reviews', async (request, response) => {
  const reviews = await Review.find({ approved: true }).sort({ createdAt: -1 }).limit(30).lean()
  response.json({ reviews })
})

router.post('/reviews', authenticate, async (request, response) => {
  const schema = z.object({
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().min(10).max(1000),
  })
  const input = validate(schema, request.body)
  if (!input) return response.status(400).json({ error: 'A rating from 1–5 and a 10–1000 character comment are required' })
  const review = await Review.create({
    ...input,
    userId: request.user.id,
    name: request.user.name,
    approved: false,
  })
  response.status(201).json({ review, message: 'Your review was submitted for administrator approval' })
})

router.post('/contact', async (request, response) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(254),
    message: z.string().trim().min(10).max(3000),
  })
  const input = validate(schema, request.body)
  if (!input) return response.status(400).json({ error: 'Please provide a name, valid email, and a message of at least 10 characters' })
  const contactMessage = await ContactMessage.create(input)
  response.status(201).json({ id: contactMessage.id, message: 'Your message has been received' })
})

router.post('/subscribe', async (request, response) => {
  const schema = z.object({
    email: z.string().trim().email().max(254),
    phone: z.string().trim().max(40).optional(),
    telegramChatId: z.string().trim().max(100).optional(),
    region: z.enum(['rapti', 'koshi']).default('rapti'),
  }).refine((value) => value.email || value.phone || value.telegramChatId)
  const input = validate(schema, request.body)
  if (!input) return response.status(400).json({ error: 'Provide a valid email, phone, or Telegram contact' })
  const subscription = await Subscription.findOneAndUpdate(
    { email: input.email.toLowerCase(), region: input.region },
    { $set: { ...input, email: input.email.toLowerCase(), active: true } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  )
  response.status(201).json({ id: subscription.id, message: 'You are subscribed to region alerts' })
})

router.get('/settings', async (request, response) => {
  const settings = await Settings.findOne({ key: 'global' }).lean()
  response.json({ thresholds: settings?.thresholds || DEFAULT_THRESHOLDS })
})

router.put('/admin/settings', admin, async (request, response) => {
  const schema = z.object({
    alertEnterCm: z.number().positive().max(1000),
    alertExitCm: z.number().positive().max(1000),
    dangerEnterCm: z.number().positive().max(1000),
    dangerExitCm: z.number().positive().max(1000),
  }).refine((value) =>
    value.dangerEnterCm < value.dangerExitCm
    && value.dangerExitCm < value.alertEnterCm
    && value.alertEnterCm < value.alertExitCm,
  )
  const thresholds = validate(schema, request.body)
  if (!thresholds) return response.status(400).json({ error: 'Thresholds must be positive and ordered: danger enter < danger exit < alert enter < alert exit' })
  const settings = await Settings.findOneAndUpdate(
    { key: 'global' }, { $set: { thresholds } }, { upsert: true, new: true, runValidators: true },
  )
  response.json({ thresholds: settings.thresholds })
})

router.get('/admin/users', ...admin, async (request, response) => {
  response.json({ users: await User.find().select('name email role createdAt').sort({ createdAt: -1 }).lean() })
})

router.patch('/admin/users/:id/role', ...admin, async (request, response) => {
  const input = validate(z.object({ role: z.enum(['user', 'admin']) }), request.body)
  if (!input || !mongoose.isValidObjectId(request.params.id)) return response.status(400).json({ error: 'Valid user id and role are required' })
  if (String(request.user.id) === request.params.id && input.role !== 'admin') {
    return response.status(400).json({ error: 'You cannot remove your own administrator role' })
  }
  const user = await User.findByIdAndUpdate(request.params.id, { role: input.role }, { new: true }).select('name email role')
  if (!user) return response.status(404).json({ error: 'User not found' })
  response.json({ user })
})

router.get('/admin/reviews', ...admin, async (request, response) => {
  response.json({ reviews: await Review.find().sort({ createdAt: -1 }).lean() })
})

router.patch('/admin/reviews/:id', ...admin, async (request, response) => {
  const input = validate(z.object({ approved: z.boolean() }), request.body)
  if (!input || !mongoose.isValidObjectId(request.params.id)) return response.status(400).json({ error: 'Review id and approval state are required' })
  const review = await Review.findByIdAndUpdate(request.params.id, { approved: input.approved }, { new: true })
  if (!review) return response.status(404).json({ error: 'Review not found' })
  response.json({ review })
})

router.get('/admin/messages', ...admin, async (request, response) => {
  response.json({ messages: await ContactMessage.find().sort({ createdAt: -1 }).lean() })
})

router.get('/admin/devices', ...admin, async (request, response) => {
  const devices = await Device.find().populate('regionId', 'name slug').sort({ lastSeen: -1 }).lean()
  response.json({
    devices: devices.map((device) => ({
      ...device,
      online: Boolean(device.lastSeen && Date.now() - new Date(device.lastSeen).getTime() < 5 * 60 * 1000),
    })),
  })
})

module.exports = router
