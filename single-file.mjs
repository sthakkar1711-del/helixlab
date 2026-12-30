// Folds dist-single/ into one self-contained HTML file: helixlab.html
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = 'dist-single'
let html = readFileSync(join(dir, 'index.html'), 'utf8')

html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/g, (_, file) => {
  return `<style>${readFileSync(join(dir, file), 'utf8')}</style>`
})

let script = ''
html = html.replace(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/g, (_, file) => {
  script = readFileSync(join(dir, file), 'utf8').replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')
  return ''
})
html = html.replace(/<link rel="modulepreload"[^>]*>/g, '')
html = html.replace('</body>', () => `<script type="module">${script}</script>\n</body>`)

writeFileSync(join(dir, 'helixlab.html'), html)
console.log(`helixlab.html  ${(html.length / 1024).toFixed(0)} kB`)
