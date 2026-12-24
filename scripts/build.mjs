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

function stats(data, t) {
  const items = [
    [n(data.days.reduce((s, [, c]) => s + c, 0)), `contributions since ${FIRST_YEAR}`],
    [n(data.lastYear), 'in the last 12 months'],
    [n(data.hours.total), 'hours of coding'],
  ]
  return `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="92" viewBox="0 0 560 92" role="img" aria-label="${items.map(([v, k]) => `${v} ${k}`).join(', ')}">
<g font-family="-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif" text-anchor="middle">
${items
  .map(([v, k], i) => `<text x="${94 + i * 186}" y="44" font-size="32" font-weight="700" fill="${i === 1 ? t.mark : t.ink}">${v}</text><text x="${94 + i * 186}" y="70" font-size="14" fill="${t.soft}">${k}</text>`)
  .join('\n')}
</g><path stroke="${t.line}" d="M187 14v64M373 14v64"/></svg>
`
}

const data = await load()
await writeFile(at('../assets/banner.svg'), scene(data))
for (const [name, t] of Object.entries(THEMES)) await writeFile(at(`../assets/stats-${name}.svg`), stats(data, t))
console.log(`Drawn from the numbers of ${data.date}.`)
