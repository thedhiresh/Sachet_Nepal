require('dotenv').config({ path: require('node:path').resolve(__dirname, '../../../.env') })

const bcrypt = require('bcryptjs')
const mongoose = require('mongoose')
const { User, Region, Device, Place, Settings } = require('../models')
const { DEFAULT_THRESHOLDS } = require('../services/zoneService')

const places = [
  { name: 'Bharatpur Community Fuel Station (placeholder)', category: 'Petrol pumps', address: 'Bharatpur-10, Chitwan (editable demo listing)', phone: '+977-56-000000', region: 'rapti', latitude: 27.6767, longitude: 84.4328 },
  { name: 'Bharatpur Area Police Office (placeholder)', category: 'Police stations', address: 'Bharatpur-10, Chitwan (verify before launch)', phone: '+977-56-000000', region: 'rapti', latitude: 27.6785, longitude: 84.4335 },
  { name: 'Community Guest House (placeholder)', category: 'Hotels', address: 'Bharatpur, Chitwan (editable demo listing)', phone: '+977-56-000000', region: 'rapti', latitude: 27.6811, longitude: 84.4289 },
  { name: 'Rapti Volunteer Network (placeholder)', category: 'Volunteer groups', address: 'Bharatpur, Chitwan (contact and location need verification)', phone: '+977-9800000000', region: 'rapti', latitude: 27.6728, longitude: 84.4392 },
  { name: 'Koshi Demo Service Point', category: 'Volunteer groups', address: 'Demo listing only; not a verified emergency service', phone: '', region: 'koshi', latitude: 26.4525, longitude: 87.2718 },
].map((place) => ({ ...place, editablePlaceholder: true }))

async function seed() {
  if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI in the repository .env file before seeding')
  if (!process.env.DEVICE_API_KEY) throw new Error('Set DEVICE_API_KEY in the repository .env file before seeding')
  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 12) {
    throw new Error('Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters before seeding')
  }

  await mongoose.connect(process.env.MONGODB_URI)
  const [rapti, koshi] = await Promise.all([
    Region.findOneAndUpdate(
      { slug: 'rapti' },
      { $set: { name: 'Rapti · Bharatpur', latitude: 27.6767, longitude: 84.4328, demo: false } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ),
    Region.findOneAndUpdate(
      { slug: 'koshi' },
      { $set: { name: 'Koshi (Demo data)', latitude: 26.4525, longitude: 87.2718, demo: true } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ),
  ])
  const deviceKeyHash = await bcrypt.hash(process.env.DEVICE_API_KEY, 12)
  await Device.findOneAndUpdate(
    { deviceId: 'rapti-main-01' },
    { $set: { apiKeyHash: deviceKeyHash, regionId: rapti.id } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  )
  const email = process.env.ADMIN_EMAIL.toLowerCase()
  await User.findOneAndUpdate(
    { email },
    {
      $set: { role: 'admin' },
      $setOnInsert: {
        name: process.env.ADMIN_NAME || 'Site Administrator',
        email,
        passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12),
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  )
  await Settings.findOneAndUpdate(
    { key: 'global' },
    { $setOnInsert: { thresholds: DEFAULT_THRESHOLDS } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  )
  for (const place of places) {
    await Place.findOneAndUpdate(
      { name: place.name, region: place.region },
      { $set: place },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    )
  }
  console.log(`Seeded regions, Rapti device, default thresholds, ${places.length} editable placeholder places, and administrator ${email}`)
}

seed()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await mongoose.disconnect()
  })
