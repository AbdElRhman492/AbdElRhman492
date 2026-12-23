// Draws the pictures in assets/ from live numbers.
//   node scripts/build.mjs            fetch, then draw
//   node scripts/build.mjs --offline  draw again from scripts/data.json
// Needs Node 20+ and GITHUB_TOKEN (any token: it only reads public totals).
import { readFile, writeFile } from 'node:fs/promises'

const LOGIN = 'AbdElRhman492'
const WAKATIME = '22a3dcfa-9b04-42e5-84d5-701b0af64783'
const FIRST_YEAR = 2022
const at = (path) => new URL(path, import.meta.url)

const THEMES = {
  light: { ink: '#1f2328', soft: '#59636e', line: '#d1d9e0', mark: '#3451e6' },
  dark: { ink: '#f0f6fc', soft: '#9198a1', line: '#3d444d', mark: '#7488ff' },
}

/* ---------- numbers ---------- */

async function contributions(today) {
  const years = []
  for (let y = FIRST_YEAR; y <= today.getUTCFullYear(); y++) years.push(y)
  const query = `{ user(login: "${LOGIN}") { createdAt
    last: contributionsCollection { contributionCalendar { totalContributions } }
    ${years.map((y) => `y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${y}-12-31T23:59:59Z") {
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } } }`).join('\n')} } }`
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'user-agent': 'profile-readme' },
    body: JSON.stringify({ query }),
  })
  const body = await res.json()
  if (!res.ok || body.errors) throw new Error(`GitHub: ${res.status} ${JSON.stringify(body.errors ?? body)}`)
  const user = body.data.user
  const until = today.toISOString().slice(0, 10)
  const from = user.createdAt.slice(0, 10)
  const days = years
    .flatMap((y) => user[`y${y}`].contributionCalendar.weeks.flatMap((w) => w.contributionDays))
    .filter((d) => d.date >= from && d.date <= until)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => [d.date, d.contributionCount])
  return {
    days,
    lastYear: user.last.contributionCalendar.totalContributions,
    byYear: years.map((y) => [y, user[`y${y}`].contributionCalendar.totalContributions]),
  }
}

async function hours() {
  const res = await fetch(`https://wakatime.com/api/v1/users/${WAKATIME}/stats/all_time`, {
    headers: { 'user-agent': 'profile-readme' },
  })
  if (!res.ok) throw new Error(`WakaTime: ${res.status}`)
  const { data } = await res.json()
  return {
    total: Math.floor(data.total_seconds_including_other_language / 3600),
    languages: data.languages.map((l) => [l.name, Math.round(l.total_seconds / 3600)]),
  }
}

async function load() {
  const saved = JSON.parse(await readFile(at('data.json'), 'utf8').catch(() => 'null'))
  if (process.argv.includes('--offline')) return saved
  const today = new Date()
  const fresh = { date: today.toISOString().slice(0, 10), ...(await contributions(today)), hours: null }
  fresh.hours = await hours().catch((e) => {
    if (!saved) throw e
    console.warn(`${e.message}. Keeping the saved hours.`)
    return saved.hours
  })
  // The all-time total only grows. A big drop means the token could not see the private counts.
  const sum = (d) => d.days.reduce((n, [, c]) => n + c, 0)
  if (saved && sum(fresh) < sum(saved) * 0.9) {
    throw new Error(`Total fell from ${sum(saved)} to ${sum(fresh)}. Nothing was written.`)
  }
  await writeFile(at('data.json'), JSON.stringify(fresh) + '\n')
  return fresh
}

/* ---------- drawing ---------- */

const n = (v) => v.toLocaleString('en-US')
const r = (v) => Math.round(v * 100) / 100
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

function svg({ w, h, title, css, body, font }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<style>
@font-face{font-family:Inter;font-weight:100 900;src:url(data:font/woff2;base64,${font}) format("woff2")}
text{font-family:Inter,system-ui,sans-serif}
${css}
</style>
${body}
</svg>
`
}

const sunday = (date) => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - d.getUTCDay())
  return d.toISOString().slice(0, 10)
}

function hero(data, t, font) {
  const weeks = new Map()
  for (const [date, count] of data.days) weeks.set(sunday(date), (weeks.get(sunday(date)) ?? 0) + count)
  const list = [...weeks].sort(([a], [b]) => a.localeCompare(b))
  const total = list.reduce((s, [, c]) => s + c, 0)
  const top = Math.max(...list.map(([, c]) => c))
  const W = 840, BASE = 316, TALL = 292
  const step = W / list.length
  const bar = step * 0.72
  const bars = list
    .map(([, c], i) => {
      if (!c) return ''
      const hgt = Math.max(1.5, (c / top) * TALL)
      return `M${r(i * step)} ${BASE}v${r(-hgt)}h${r(bar)}v${r(hgt)}z`
    })
    .join('')
  const years = data.byYear
    .map(([y]) => {
      const i = list.findIndex(([d]) => d >= `${y}-01-01`)
      return `<text class="axis" x="${r(Math.max(0, i) * step)}" y="340">${y}</text>`
    })
    .join('')
  const title = `Abdelrhman Nasr Uldin, full-stack developer in Egypt. ${n(total)} GitHub contributions since ${FIRST_YEAR}, one bar per week; the busiest week had ${n(top)}.`
  return svg({
    w: W, h: 352, title, font,
    css: `.name{font-size:47px;font-weight:700;letter-spacing:-.035em;fill:${t.ink}}
.role{font-size:19px;font-weight:450;fill:${t.soft}}
.note{font-size:13.5px;font-weight:450;fill:${t.soft}}
.axis{font-size:12.5px;font-weight:450;fill:${t.soft}}
.bars{fill:${t.mark}}
.wide{display:block}.small{display:none}
@media (max-width:560px){.name{font-size:62px}.role{font-size:31px}.note,.axis{font-size:24px}.wide{display:none}.small{display:block}}
@media (prefers-reduced-motion:no-preference){.sweep{animation:sweep 1.8s cubic-bezier(.3,0,.2,1) both}}
@keyframes sweep{from{transform:scaleX(0)}to{transform:scaleX(1)}}`,
    body: `<clipPath id="c"><rect class="sweep" width="${W}" height="352"/></clipPath>
<path class="bars" clip-path="url(#c)" d="${bars}"/>
<path d="M0 ${BASE + 0.5}H${W}" stroke="${t.line}"/>
<g class="wide"><text class="name" x="-2" y="48">Abdelrhman Nasr Uldin</text>
<text class="role" x="0" y="84">Full-stack developer in Egypt</text>
<text class="note" x="0" y="284">${n(total)} contributions on GitHub, one bar per week</text>${years}</g>
<g class="small"><text class="name" x="-2" y="58">Abdelrhman</text><text class="name" x="-2" y="124">Nasr Uldin</text>
<text class="role" x="0" y="172">Full-stack developer in Egypt</text>
<text class="note" x="0" y="282">${n(total)} contributions, by week</text>${years}</g>`,
  })
}

function rows({ title, note, items, format, t, font, label }) {
  const W = 410, X = 104, TOP = 74, ROW = 34
  const max = Math.max(...items.map(([, v]) => v))
  const h = TOP + items.length * ROW + 6
  const room = W - X - 74
  const body = items
    .map(([name, v], i) => {
      const y = TOP + i * ROW
      const len = Math.max(2, (v / max) * room)
      const rad = Math.min(4, len / 2)
      return `<text class="k" x="0" y="${y + 13}">${esc(String(name))}</text>
<path fill="${t.mark}" d="M${X} ${y}h${r(len - rad)}a${rad} ${rad} 0 0 1 ${rad} ${rad}v${r(18 - 2 * rad)}a${rad} ${rad} 0 0 1 ${-rad} ${rad}h${r(-(len - rad))}z"/>
<text class="v" x="${r(X + len + 8)}" y="${y + 13.5}">${format(v)}</text>`
    })
    .join('\n')
  return svg({
    w: W, h, title: label, font,
    css: `.t{font-size:18px;font-weight:650;letter-spacing:-.015em;fill:${t.ink}}
.n{font-size:13.5px;font-weight:450;fill:${t.soft}}
.k{font-size:14px;font-weight:450;fill:${t.soft}}.v{font-size:14px;font-weight:600;fill:${t.ink}}`,
    body: `<text class="t" x="0" y="18">${esc(title)}</text>
<text class="n" x="0" y="42">${esc(note)}</text>
<path d="M${X - 0.5} ${TOP - 6}V${h - 10}" stroke="${t.line}"/>
${body}`,
  })
}

function byYear(data, t, font) {
  const now = Number(data.date.slice(0, 4))
  const items = data.byYear.map(([y, v]) => [y === now ? `${y} so far` : y, v])
  return rows({
    title: 'Contributions by year',
    note: `${n(data.lastYear)} in the last 12 months`,
    items, format: n, t, font,
    label: `Contributions by year: ${items.map(([y, v]) => `${y}, ${n(v)}`).join('; ')}.`,
  })
}

// WakaTime also counts notes, settings and lock files. These are the languages.
const LANGUAGES = ['PHP', 'TypeScript', 'JavaScript', 'Sass', 'HTML', 'C++', 'Python', 'CSS', 'Go', 'Dart']

function byLanguage(data, t, font) {
  const items = data.hours.languages.filter(([name]) => LANGUAGES.includes(name)).slice(0, 5)
  return rows({
    title: 'Hours by language',
    note: `${n(data.hours.total)} hours in the editor since 2023`,
    items, format: (v) => `${n(v)} h`, t, font,
    label: `Hours by language: ${items.map(([l, v]) => `${l}, ${n(v)}`).join('; ')}.`,
  })
}

function button(label, w, font) {
  return svg({
    w, h: 38, title: label, font,
    css: 'text{font-size:15px;font-weight:600;fill:#fff}',
    body: `<rect width="${w}" height="38" rx="9" fill="${THEMES.light.mark}"/><text x="${w / 2}" y="24.5" text-anchor="middle">${label}</text>`,
  })
}

const data = await load()
const font = (await readFile(at('inter.woff2'))).toString('base64')
for (const [name, t] of Object.entries(THEMES)) {
  await writeFile(at(`../assets/hero-${name}.svg`), hero(data, t, font))
  await writeFile(at(`../assets/years-${name}.svg`), byYear(data, t, font))
  await writeFile(at(`../assets/languages-${name}.svg`), byLanguage(data, t, font))
}
await writeFile(at('../assets/button-email.svg'), button('Email me', 104, font))
await writeFile(at('../assets/button-linkedin.svg'), button('LinkedIn', 104, font))
await writeFile(at('../assets/button-facebook.svg'), button('Facebook', 108, font))
console.log(`Drawn from the numbers of ${data.date}.`)
