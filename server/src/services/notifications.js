const providers = []

function registerNotificationProvider(provider) {
  if (!provider || typeof provider.send !== 'function') {
    throw new TypeError('Notification provider must implement send(notification)')
  }
  providers.push(provider)
}

async function dispatchZoneAlert(alert, subscriptions) {
  if (!providers.length || !subscriptions.length) return
  await Promise.all(providers.map((provider) => provider.send({ alert, subscriptions })))
}

module.exports = { registerNotificationProvider, dispatchZoneAlert }
