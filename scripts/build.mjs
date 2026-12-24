// Draws the pictures in assets/ from live numbers.
//   node scripts/build.mjs            fetch, then draw
//   node scripts/build.mjs --offline  draw again from scripts/data.json
// Needs Node 20+ and GITHUB_TOKEN (any token: it only reads public totals).
import { readFile, writeFile } from 'node:fs/promises'
import { scene } from './scene.mjs'

const LOGIN = 'AbdElRhman492'
const WAKATIME = '22a3dcfa-9b04-42e5-84d5-701b0af64783'
const FIRST_YEAR = 2022
const at = (path) => new URL(path, import.meta.url)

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

const THEMES = {
  light: { ink: '#1f2328', soft: '#59636e', line: '#d1d9e0', mark: '#b35c00' },
  dark: { ink: '#f0f6fc', soft: '#9198a1', line: '#3d444d', mark: '#ffb95e' },
}

const FONT = `font-family="-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif"`
const r = (v) => Math.round(v * 10) / 10
// On a phone the picture shrinks, so its words grow.
const PHONE = '<style>.x{font-size:13px}.y{font-size:15px}@media (max-width:420px){.x,.y{font-size:21px}.t{font-size:23px}.odd{display:none}}</style>'

// One point per week, for the last 52 weeks.
function activity(data, t) {
  const days = data.days.slice(-364)
  const weeks = Array.from({ length: 52 }, (_, i) => days.slice(i * 7, i * 7 + 7))
  const sums = weeks.map((w) => w.reduce((s, [, c]) => s + c, 0))
  const top = Math.max(...sums), X = 4, W = 552, BASE = 170, TALL = 112
  const at = sums.map((v, i) => [r(X + (i * W) / 51), r(BASE - (v / top) * TALL)])
  const line = at.map(([x, y], i) => {
    if (!i) return `M${x} ${y}`
    const mid = r((at[i - 1][0] + x) / 2)
    return `C${mid} ${at[i - 1][1]} ${mid} ${y} ${x} ${y}`
  }).join('')
  const peak = sums.indexOf(top)
  const names = weeks.map((w, i) => {
    const first = w.find(([d]) => d.endsWith('-01'))
    if (!first || at[i][0] > 535 || at[i][0] < 14) return ''
    return `<text class="x${Number(first[0].slice(5, 7)) % 2 ? '' : ' odd'}" x="${at[i][0]}" y="194" fill="${t.soft}" text-anchor="middle">${new Date(first[0]).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })}</text>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="560" viewBox="0 0 560 202" role="img" aria-label="${n(data.lastYear)} contributions in the last 12 months. The busiest week had ${n(top)}.">
<defs><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="${t.mark}" stop-opacity=".38"/><stop offset="1" stop-color="${t.mark}" stop-opacity="0"/></linearGradient></defs>
${PHONE}<g ${FONT}><text class="t" x="4" y="24" font-size="17" font-weight="600" fill="${t.ink}">${n(data.lastYear)} contributions in the last 12 months</text>
<path stroke="${t.line}" d="M4 ${BASE + 0.5}H556"/><path fill="url(#g)" d="${line}L556 ${BASE}L4 ${BASE}z"/>
<path fill="none" stroke="${t.mark}" stroke-width="2.5" stroke-linejoin="round" d="${line}"/>
<circle cx="${at[peak][0]}" cy="${at[peak][1]}" r="4.5" fill="${t.mark}"/><text x="${at[peak][0] - 10}" y="${at[peak][1] + 4}" class="x" text-anchor="end" font-weight="600" fill="${t.ink}">${n(top)} in one week</text>${names}</g></svg>
`
}

// WakaTime also counts notes, settings and lock files. These are the languages, in GitHub's own colours.
const COLOURS = { PHP: '#777bb4', TypeScript: '#3178c6', JavaScript: '#f1e05a', Sass: '#cc6699', HTML: '#e34c26', 'C++': '#f34b7d', Python: '#3572a5', CSS: '#8f5fd0', Dart: '#00b4ab' }

function languages(data, t) {
  const list = data.hours.languages.filter(([name, v]) => COLOURS[name] && v).slice(0, 6)
  const sum = list.reduce((s, [, v]) => s + v, 0)
  let x = 4
  const bars = list.map(([name, v]) => {
    const w = (v / sum) * 552
    const bar = `<rect x="${r(x)}" y="40" width="${r(w - 2)}" height="12" fill="${COLOURS[name]}"/>`
    x += w
    return bar
  }).join('')
  const names = list.map(([name, v], i) => `<circle cx="${10 + (i % 3) * 190}" cy="${80 + Math.floor(i / 3) * 32}" r="5.5" fill="${COLOURS[name]}"/><text class="y" x="${22 + (i % 3) * 190}" y="${85 + Math.floor(i / 3) * 32}" fill="${t.ink}">${name} <tspan fill="${t.soft}">${n(v)} h</tspan></text>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="560" viewBox="0 0 560 126" role="img" aria-label="Hours by language: ${list.map(([l, v]) => `${l} ${n(v)}`).join(', ')}.">
${PHONE}<g ${FONT}><text class="t" x="4" y="24" font-size="17" font-weight="600" fill="${t.ink}">Hours by language</text>
<clipPath id="c"><rect x="4" y="40" width="550" height="12" rx="6"/></clipPath><g clip-path="url(#c)">${bars}</g>${names}</g></svg>
`
}

const data = await load()
await writeFile(at('../assets/banner.svg'), scene(data))
for (const [name, t] of Object.entries(THEMES)) {
  await writeFile(at(`../assets/activity-${name}.svg`), activity(data, t))
  await writeFile(at(`../assets/languages-${name}.svg`), languages(data, t))
}
console.log(`Drawn from the numbers of ${data.date}.`)
