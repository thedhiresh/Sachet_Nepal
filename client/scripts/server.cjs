const http = require('http')
const fs = require('fs')
const path = require('path')

const port = Number(process.env.PORT || 5173)
const root = path.join(__dirname, '..', 'dist')

if (!fs.existsSync(root)) {
  require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'build.cjs')], { stdio: 'inherit' })
}

const mimeTypes = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}

const server = http.createServer((request, response) => {
  if (request.url.startsWith('/api/')) {
    const proxy = http.request({
      hostname: '127.0.0.1',
      port: 5000,
      path: request.url,
      method: request.method,
      headers: request.headers,
    }, (proxyResponse) => {
      response.writeHead(proxyResponse.statusCode || 500, proxyResponse.headers)
      proxyResponse.pipe(response)
    })
    proxy.on('error', () => {
      response.writeHead(502, { 'Content-Type': 'application/json' })
      response.end(JSON.stringify({ error: 'Sachet Nepal API is not running on port 5000' }))
    })
    request.pipe(proxy)
    return
  }

  const requestPath = request.url === '/' ? '/index.html' : request.url.split('?')[0]
  const filePath = path.join(root, requestPath)

  fs.readFile(filePath, (error, data) => {
    if (error) {
      response.writeHead(404)
      response.end('Not found')
      return
    }
    response.writeHead(200, { 'Content-Type': mimeTypes[path.extname(filePath)] || 'application/octet-stream' })
    response.end(data)
  })
})

server.listen(port, () => {
  console.log(`Sachet Nepal frontend: http://localhost:${port}`)
})
