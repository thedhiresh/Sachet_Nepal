const esbuild = require('esbuild-wasm')
const path = require('path')

async function build() {
  await esbuild.build({
    entryPoints: [path.join(__dirname, '..', 'src', 'main.jsx')],
    outfile: path.join(__dirname, '..', 'dist', 'assets', 'app.js'),
    bundle: true,
    minify: true,
    format: 'esm',
    jsx: 'automatic',
    loader: {
      '.jsx': 'jsx',
      '.css': 'css',
    },
  })

  require('fs').copyFileSync(
    path.join(__dirname, '..', 'index.html'),
    path.join(__dirname, '..', 'dist', 'index.html'),
  )
  console.log('Built Sachet Nepal frontend in dist/')
}

build().catch((error) => {
  console.error(error)
  process.exit(1)
})
