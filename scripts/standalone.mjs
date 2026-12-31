import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const dir = 'dist'
const read = (file) => readFileSync(join(dir, file), 'utf8')
const data = (file, mime) =>
  'data:' + mime + ';base64,' + readFileSync(join(dir, file)).toString('base64')
const icon = data('mesh.svg', 'image/svg+xml')
const shell = read('index.html')
const cssFile = shell.match(/href="\.\/(assets\/[^"]+\.css)"/)?.[1]
const jsFile = shell.match(/src="\.\/(assets\/[^"]+\.js)"/)?.[1]
assert(jsFile && cssFile, 'Build the static site first.')
const css = read(cssFile).replace(
  /url\(["']?(?:\.\/)?([\w-]+\.woff2)["']?\)/g,
  (_, file) => 'url(' + data('assets/' + file, 'font/woff2') + ')',
)
const js = read(jsFile)
  .replaceAll('./mesh.svg', icon)
  .replace(/<\/script/gi, '<\\/script')
const notices = read('THIRD_PARTY_NOTICES.txt') + '\n' + readFileSync('LICENSE', 'utf8')
const html = shell
  .replace('./mesh.svg', icon)
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + css + '</style>')
  .replace(
    /<script type="module"[^>]+><\/script>/,
    () => '<script type="module">' + js + '</script>',
  )
  .replace(
    '</body>',
    () =>
      '<pre hidden>' + notices.replaceAll('&', '&amp;').replaceAll('<', '&lt;') + '</pre></body>',
  )
assert(!html.includes('src="./assets/') && !html.includes('url(./'), 'Unresolved asset')
writeFileSync('VeriMesh-OS.html', html)
