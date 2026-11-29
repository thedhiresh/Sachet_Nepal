const test = require('node:test')
const assert = require('node:assert/strict')
const { classifyZone } = require('./zoneService')

test('uses the highest-priority danger threshold', () => {
  assert.equal(classifyZone(15), 'DANGER')
  assert.equal(classifyZone(8, 'SAFE'), 'DANGER')
})

test('applies alert hysteresis around 30 and 32 cm', () => {
  assert.equal(classifyZone(30), 'ALERT')
  assert.equal(classifyZone(31, 'SAFE'), 'SAFE')
  assert.equal(classifyZone(31, 'ALERT'), 'ALERT')
  assert.equal(classifyZone(32, 'ALERT'), 'SAFE')
})

test('applies danger hysteresis around 15 and 17 cm', () => {
  assert.equal(classifyZone(14, 'ALERT'), 'DANGER')
  assert.equal(classifyZone(16, 'DANGER'), 'DANGER')
  assert.equal(classifyZone(17, 'DANGER'), 'ALERT')
  assert.equal(classifyZone(35, 'DANGER'), 'ALERT')
  assert.equal(classifyZone(35, 'ALERT'), 'SAFE')
})

test('rejects invalid measurements and inconsistent thresholds', () => {
  assert.throws(() => classifyZone(-1), TypeError)
  assert.throws(() => classifyZone(Number.NaN), TypeError)
  assert.throws(() => classifyZone(20, 'SAFE', {
    alertEnterCm: 30, alertExitCm: 29, dangerEnterCm: 15, dangerExitCm: 17,
  }), RangeError)
})
