const app = require('../server/src/server')

module.exports = (request, response) => {
  const url = new URL(request.url, 'http://vercel.local')
  const route = url.searchParams.get('_path')

  if (route !== null) {
    url.searchParams.delete('_path')
    request.url = `/api/${route}${url.search}`
  }

  return app(request, response)
}
