// Збирає застосунок в один самодостатній HTML-файл (dist-single/index.html):
// скрипти, стилі та всі задачі вбудовані. Його можна відкрити двічі клацнувши
// або викласти будь-куди як одну сторінку.
//
//   node scripts/build-single.mjs

import { execSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

execSync('npx vite build --base ./ --outDir dist-single-tmp', { stdio: 'inherit' })

const tmp = 'dist-single-tmp'
let html = readFileSync(join(tmp, 'index.html'), 'utf8')

// Не даємо рядкам у коді закрити тег <script> / <style> достроково.
const safe = (text, tag) => text.replaceAll(`</${tag}`, `<\\/${tag}`)

html = html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/, (_, src) => {
  const code = readFileSync(join(tmp, src), 'utf8')
  return `<script type="module">${safe(code, 'script')}</script>`
})
html = html.replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (tag, href) => {
  if (/^https?:/.test(href)) return tag // шрифти Google залишаємо посиланням
  const css = readFileSync(join(tmp, href), 'utf8')
  return `<style>${safe(css, 'style')}</style>`
})

const data = {}
for (const name of readdirSync('public/puzzles')) {
  if (name.endsWith('.json')) {
    data[name] = JSON.parse(readFileSync(join('public/puzzles', name), 'utf8'))
  }
}
const dataScript = `<script>window.__PUZZLE_DATA__=${safe(JSON.stringify(data), 'script')}</script>`
html = html.replace('</head>', `${dataScript}</head>`)

mkdirSync('dist-single', { recursive: true })
writeFileSync('dist-single/index.html', html)
console.log(`dist-single/index.html: ${(html.length / 1024).toFixed(0)} КБ`)
