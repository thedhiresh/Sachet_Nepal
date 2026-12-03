const assert = require('node:assert/strict')
const { test } = require('node:test')
const { PLACE_CATEGORIES, Place } = require('./index')

const placeDetails = {
  name: 'Community resource',
  address: 'Verified local address',
  region: 'rapti',
  latitude: 27.6767,
  longitude: 84.4328,
}

test('accepts each configured nearby-help category', () => {
  for (const category of PLACE_CATEGORIES) {
    const error = new Place({ ...placeDetails, category }).validateSync()
    assert.equal(error, undefined, `${category} should be accepted`)
  }
})

test('rejects categories outside the configured list', () => {
  const error = new Place({ ...placeDetails, category: 'Unverified service' }).validateSync()
  assert.ok(error?.errors.category)
})
