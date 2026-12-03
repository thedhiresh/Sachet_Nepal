const mongoose = require('mongoose')

const PLACE_CATEGORIES = Object.freeze([
  'Petrol pumps',
  'Police stations',
  'Hospitals',
  'Ambulance services',
  'Hotels',
  'NGOs',
  'Volunteer groups',
  'Other',
])

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
}, { timestamps: true })

const placeSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  category: { type: String, enum: PLACE_CATEGORIES, required: true },
  address: { type: String, required: true, trim: true },
  phone: { type: String, default: '' },
  region: { type: String, enum: ['rapti', 'koshi'], required: true, index: true },
  latitude: { type: Number, required: true },
  longitude: { type: Number, required: true },
  editablePlaceholder: { type: Boolean, default: false },
}, { timestamps: true })

const regionSchema = new mongoose.Schema({
  name: { type: String, required: true },
  slug: { type: String, required: true, unique: true, lowercase: true },
  latitude: { type: Number, required: true },
  longitude: { type: Number, required: true },
  demo: { type: Boolean, default: false },
}, { timestamps: true })

const deviceSchema = new mongoose.Schema({
  deviceId: { type: String, required: true, unique: true, trim: true },
  apiKeyHash: { type: String, required: true, select: false },
  regionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Region', required: true },
  lastSeen: Date,
  signal: { type: Number, min: 0, max: 100 },
  battery: { type: Number, min: 0, max: 100 },
}, { timestamps: true })

const readingSchema = new mongoose.Schema({
  deviceId: { type: String, required: true, index: true },
  distanceCm: { type: Number, required: true, min: 0, max: 10000 },
  flow: { type: Number, min: 0 },
  zone: { type: String, enum: ['SAFE', 'ALERT', 'DANGER'], required: true },
  timestamp: { type: Date, default: Date.now, index: true },
}, { versionKey: false })
readingSchema.index({ deviceId: 1, timestamp: -1 })

const alertSchema = new mongoose.Schema({
  regionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Region', required: true, index: true },
  deviceId: { type: String, required: true },
  fromZone: { type: String, enum: ['SAFE', 'ALERT', 'DANGER'] },
  toZone: { type: String, enum: ['SAFE', 'ALERT', 'DANGER'], required: true },
  distanceCm: { type: Number, required: true },
  timestamp: { type: Date, default: Date.now, index: true },
}, { versionKey: false })

const reviewSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, required: true, trim: true, maxlength: 1000 },
  approved: { type: Boolean, default: false },
}, { timestamps: true })

const contactMessageSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, lowercase: true, trim: true },
  message: { type: String, required: true, trim: true, maxlength: 3000 },
  status: { type: String, enum: ['new', 'read', 'resolved'], default: 'new' },
}, { timestamps: true })

const subscriptionSchema = new mongoose.Schema({
  email: { type: String, required: true, lowercase: true, trim: true },
  phone: { type: String, trim: true },
  telegramChatId: { type: String, trim: true },
  region: { type: String, enum: ['rapti', 'koshi'], default: 'rapti' },
  active: { type: Boolean, default: true },
}, { timestamps: true })
subscriptionSchema.index({ email: 1, region: 1 }, { unique: true })

const settingsSchema = new mongoose.Schema({
  key: { type: String, unique: true, default: 'global' },
  thresholds: {
    alertEnterCm: { type: Number, default: 30 },
    alertExitCm: { type: Number, default: 32 },
    dangerEnterCm: { type: Number, default: 15 },
    dangerExitCm: { type: Number, default: 17 },
  },
}, { timestamps: true })

module.exports = {
  PLACE_CATEGORIES,
  User: mongoose.models.User || mongoose.model('User', userSchema),
  Place: mongoose.models.Place || mongoose.model('Place', placeSchema),
  Region: mongoose.models.Region || mongoose.model('Region', regionSchema),
  Device: mongoose.models.Device || mongoose.model('Device', deviceSchema),
  Reading: mongoose.models.Reading || mongoose.model('Reading', readingSchema),
  Alert: mongoose.models.Alert || mongoose.model('Alert', alertSchema),
  Review: mongoose.models.Review || mongoose.model('Review', reviewSchema),
  ContactMessage: mongoose.models.ContactMessage || mongoose.model('ContactMessage', contactMessageSchema),
  Subscription: mongoose.models.Subscription || mongoose.model('Subscription', subscriptionSchema),
  Settings: mongoose.models.Settings || mongoose.model('Settings', settingsSchema),
}
