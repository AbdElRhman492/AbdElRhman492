// The picture at the top: a rooftop in Cairo at night. The city is drawn from real work:
// every building is one month of GitHub contributions, and every lit window is ten of them.

const W = 1200, H = 620
const GROUND = 452          // where the city stands
const WATER = 480           // where the Nile starts
const CITY = 402            // the first month
const PER_WINDOW = 10
const ROW = 6.6             // height of one row of two windows

const r = (v) => Math.round(v * 100) / 100
const n = (v) => v.toLocaleString('en-US')
// Always the same "random" number for the same seed, so a redraw only changes what the data changed.
const rnd = (seed) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

const SKY = {
    sky: [['0', '#040920'], ['.42', '#0a1a4d'], ['.78', '#1f4390'], ['1', '#4f6fb0']],
    glow: '#ffae57', glowOpacity: 0.8,
    ink: '#f4f7ff', soft: '#b9c8ee',
    far: '#1c3a80', farther: '#2c4f9b', pyramid: ['#4a5a94', '#2b407f'],
    body: ['#1a2c6b', '#0a1236'], edge: '#3a55a8', window: '#ffd38a', window2: '#fff1cf',
    quay: '#0a1236', quayInk: '#9fb2e4',
    water: ['#28498f', '#060c2a'], shine: '#ffc885', reflect: 0.42,
    front: '#050918', front2: '#0b1331', rim: '#5f86ff', skin: '#c98d63', screen: '#8fc2ff',
    sail: '#dfe8ff',
}

function months(data) {
  const sum = new Map()
  for (const [date, count] of data.days) sum.set(date.slice(0, 7), (sum.get(date.slice(0, 7)) ?? 0) + count)
  return [...sum]
}

function city(list, c) {
  const step = (W - CITY - 14) / list.length
  const wide = step - 1.6
  const body = [], shade = [], tops = [], trees = []
  const lights = ['', '', '', '']
  list.forEach(([, count], i) => {
    const x = CITY + i * step
    const windows = Math.round(count / PER_WINDOW)
    if (!windows) {
      if (rnd(i) > 0.45) trees.push(palm(x + wide / 2, GROUND, 13 + rnd(i + 9) * 9))
      return
    }
    const rows = Math.ceil(windows / 2)
    const h = rows * ROW + 7
    const top = GROUND - h
    body.push(`M${r(x)} ${GROUND}V${r(top)}h${r(wide)}V${GROUND}z`)
    shade.push(`M${r(x + wide * 0.86)} ${GROUND}V${r(top)}h${r(wide * 0.14)}V${GROUND}z`)
    // What stands on the roof says nothing about the numbers, so it stays thin.
    const kind = i % 4
    if (rows > 8 && kind === 0) tops.push(`M${r(x + wide / 2 - 0.6)} ${r(top)}v-20h1.2v20z`)
    if (rows > 3 && kind === 1) tops.push(`M${r(x + 2)} ${r(top)}v-5h${r(wide * 0.45)}v5z`)
    if (rows > 8 && kind === 3) tops.push(`M${r(x + 3)} ${r(top)}v-6h${r(wide - 6)}v6zM${r(x + wide / 2 - 0.5)} ${r(top - 6)}v-11h1v11z`)
    for (let k = 0; k < windows; k++) {
      const wx = x + (k % 2 ? wide * 0.53 : wide * 0.17)
      const wy = GROUND - 7 - Math.floor(k / 2) * ROW
      const group = Math.floor(rnd(i * 53 + k) * 4)
      lights[group] += `M${r(wx)} ${r(wy)}h${r(wide * 0.27)}v3.7h${r(-wide * 0.27)}z`
    }
  })
  return `<path fill="url(#body)" d="${body.join('')}"/><path fill="${c.edge}" opacity=".35" d="${shade.join('')}"/>
<path fill="${c.body[0]}" d="${tops.join('')}"/><g fill="${c.body[1]}">${trees.join('')}</g>
<path class="w w0" fill="${c.window}" d="${lights[0]}"/><path class="w w1" fill="${c.window}" d="${lights[1]}"/>
<path class="w w2" fill="${c.window2}" d="${lights[2]}"/><path class="w w3" fill="${c.window}" opacity=".62" d="${lights[3]}"/>`
}

function palm(x, y, h) {
  const leaf = (dx, dy, bend) => `M${r(x)} ${r(y - h)}q${r(dx * 0.5)} ${r(-bend)} ${dx} ${dy}q${r(-dx * 0.45)} ${r(-dy * 0.9 - 1)} ${-dx} ${r(-dy + 1.4)}z`
  return `<path d="M${r(x - 0.8)} ${y}l.4 ${-h}h1l.5 ${h}z${leaf(7, 3, 4)}${leaf(-7, 3, 4)}${leaf(5.5, -2.5, 4)}${leaf(-5.5, -2.5, 4)}${leaf(5, 7, 1)}${leaf(-5, 7, 1)}"/>`
}

// Low roofs far away: a haze behind the city, too low to be read as data.
function haze(seed, base, low, high, wide) {
  let d = `M-10 ${base}`
  for (let x = -10, i = 0; x < W + 10; i++) {
    const w = wide * (0.6 + rnd(seed + i) * 0.9)
    d += `V${r(base - low - rnd(seed + i * 3.7) * (high - low))}h${r(w)}`
    x += w
  }
  return `${d}V${base}z`
}

function pyramids(c) {
  const one = (x, half, h) => `<path fill="${c.pyramid[0]}" d="M${x - half} ${GROUND}L${x} ${GROUND - h}L${x + half * 0.42} ${GROUND}z"/><path fill="${c.pyramid[1]}" d="M${x} ${GROUND - h}L${x + half} ${GROUND}H${r(x + half * 0.42)}z"/>`
  return one(664, 62, 74) + one(566, 92, 112) + one(452, 98, 122)
}

function cairoTower(x, c) {
  const y = GROUND
  return `<g fill="${c.far}"><path d="M${x - 9} ${y}L${x - 4.6} ${y - 176}h9.2L${x + 9} ${y}z"/>
<path d="M${x - 4.6} ${y - 176}l-7-20h23.2l-7 20zM${x - 10} ${y - 199}h20v-7h-20zM${x - 6} ${y - 206}h12v-7h-12zM${x - 1} ${y - 213}h2v-34h-2z"/></g>
<path fill="none" stroke="${c.farther}" stroke-width="1" d="${Array.from({ length: 10 }, (_, i) => `M${r(x - 8.4 + i * 0.42)} ${y - 4 - i * 17}L${r(x + 8 - i * 0.42)} ${y - 21 - i * 17}M${r(x + 8.4 - i * 0.42)} ${y - 4 - i * 17}L${r(x - 8 + i * 0.42)} ${y - 21 - i * 17}`).join('')}"/>`
}

function felucca(c) {
  return `<g class="boat"><g transform="translate(720 556)"><path fill="${c.front}" d="M-40 0h84q-8 14-22 14h-42q-14 0-20-14z"/>
<path stroke="${c.front}" stroke-width="2.4" d="M-6 0V-34M-34-8L26-100"/><path fill="${c.sail}" opacity=".94" d="M-32-10L26-99Q34-42 30-8Q0-14-32-10z"/>
<path fill="none" stroke="${c.water[1]}" stroke-opacity=".25" d="M-12-41Q16-44 32-40M6-68Q22-70 31-68"/>
<path fill="${c.sail}" opacity=".16" d="M-30 18h60l-8 34h-26z"/></g></g>`
}

function water(c) {
  const lines = [0, 1, 2].map((g) => {
    let d = ''
    for (let i = 0; i < 22; i++) {
      const y = WATER + 8 + rnd(g * 71 + i) * (H - WATER - 14)
      const near = (y - WATER) / (H - WATER)
      const x = 380 + rnd(g * 31 + i * 5.3) * 800
      d += `M${r(x)} ${r(y)}h${r(14 + near * 62 * rnd(i + g))}`
    }
    return `<path class="s s${g}" d="${d}"/>`
  })
  return `<g fill="none" stroke="${c.shine}" stroke-width="1.7" stroke-linecap="round" opacity=".5">${lines.join('')}</g>`
}

// The roof, and the person who works on it.
function roof(c) {
  const bulbs = [[124, 353], [150, 363], [177, 366], [204, 361]]
  return `<path fill="${c.front2}" d="M0 392h104v112H0z"/><path fill="${c.front}" d="M-4 384h116v10H-4z"/>
<path fill="${c.window}" d="M34 420h36v46H34z"/><path fill="none" stroke="${c.front}" stroke-width="3" d="M52 420v46M34 443h36"/>
<g fill="none" stroke="${c.front}" stroke-width="3.4" stroke-linecap="round"><path d="M62 384v-34M50 384l12-20 12 20"/></g>
<path fill="${c.front}" d="M34 316a34 34 0 0 0 52 38z"/><path stroke="${c.front}" stroke-width="2.4" d="M60 335l22-16"/><circle cx="84" cy="318" r="3.6" fill="${c.front}"/>
<path fill="none" stroke="${c.front}" stroke-width="4" stroke-linecap="round" d="M228 502V340"/>
<path fill="none" stroke="${c.front}" stroke-width="1.8" d="M100 342Q166 392 228 342"/>
${bulbs.map(([x, y], i) => `<circle class="b b${i % 3}" cx="${x}" cy="${y + 7}" r="15" fill="url(#bulb)"/><circle cx="${x}" cy="${y + 7}" r="4.3" fill="#ffe2a8"/>`).join('')}
<path fill="${c.front}" d="M0 502h388v118H0z"/><path fill="${c.front2}" d="M0 502h394v9H0z"/><path fill="${c.rim}" opacity=".5" d="M0 501h394v1.6H0z"/>
<g fill="none" stroke="${c.front2}" stroke-width="2"><path d="M0 548h388M0 586h388M60 511v37M170 511v37M280 511v37M116 548v38M226 548v38M336 548v38M60 586v34M170 586v34M280 586v34"/></g>`
}

function cat(c) {
  return `<g fill="${c.front}"><path class="tail" d="M146 497q-22 4-20 32q1 12 9 12q5-1 1-8q-5-22 12-25z"/>
<path d="M142 503q-3-30 12-42q-3-9 1-22l7 7h9l7-7q4 14 0 23q9 13 6 41z"/></g>
<path fill="none" stroke="${c.rim}" stroke-width="1.6" stroke-linecap="round" opacity=".75" d="M178 440q4 13 0 22q9 13 6 38"/>`
}

function person(c) {
  const shirt = '#17275f', jeans = '#0d1740', hair = '#070b1c'
  return `<ellipse class="glow" fill="url(#lap)" cx="366" cy="446" rx="120" ry="92"/>
<path fill="${c.front}" d="M196 480h22l-2.5 21h-17z"/><path fill="#b5532a" d="M198.5 486h17l-1.7 13h-13.6z"/><path class="steam" fill="none" stroke="${c.soft}" stroke-width="1.8" stroke-linecap="round" d="M203 474q-5-7 0-13t0-13M211 474q-5-7 0-13t0-13"/>
<path fill="none" stroke="${jeans}" stroke-width="25" stroke-linecap="round" stroke-linejoin="round" d="M272 489L374 488L379 548"/>
<path fill="${c.sail}" d="M368 553q12-4 23-1l17 9q5 4 1 8h-40q-4-8-1-16z"/>
<path fill="${shirt}" d="M252 500q-7-44 5-72q8-19 29-17q18 2 21 21q3 34-4 68z"/>
<path fill="none" stroke="${c.rim}" stroke-width="2" stroke-linecap="round" opacity=".65" d="M253 494q-6-40 5-66q5-11 14-15"/>
<path fill="${c.skin}" d="M276 396h20l1 20q-10 7-20 0z"/>
<path fill="${c.skin}" d="M272 372q2-22 24-22q20 1 21 20l5 11q0 3-5 3q1 6-2 11q-3 6-11 5q-9-1-13-6z"/>
<path fill="${hair}" d="M273 392q-13-14-7-32q8-20 32-18q19 1 22 17q-9 4-20 1q-1 9-8 11q-1 13-8 23z"/>
<path fill="none" stroke="#dbe6ff" stroke-width="2.2" d="M303 371h13v9q-6 4-12 0zM303 373l-13-2"/>
<path fill="none" stroke="${c.rim}" stroke-width="5" stroke-linecap="round" d="M273 344q14-12 26-4"/><path fill="none" stroke="${c.rim}" stroke-width="4" d="M275 343q-5 14 6 27"/><rect x="274" y="365" width="14" height="22" rx="7" fill="${c.rim}"/><rect x="278" y="369" width="6" height="14" rx="3" fill="${c.front}" opacity=".45"/>
<path fill="#aab8dc" d="M322 471h52l3 5h-56z"/><path fill="#aab8dc" d="M371 473l17-47q1-2 3-1l1 .5-17 48z"/><path class="screen" fill="${c.screen}" d="M370 470l16-44 2 .6-16 44z"/>
<path fill="none" stroke="${shirt}" stroke-width="17" stroke-linecap="round" stroke-linejoin="round" d="M281 429L290 466L322 466"/><path fill="none" stroke="#24397f" stroke-width="1.6" stroke-linecap="round" d="M290 432l7 25l22 1"/>
<path fill="none" stroke="${c.skin}" stroke-width="10" stroke-linecap="round" d="M325 466l15 1"/>`
}

export function scene(data) {
  const c = SKY
  const list = months(data)
  const total = list.reduce((s, [, v]) => s + v, 0)
  const art = city(list, c)
  let stars = ''
  for (let i = 0; i < 110; i++) {
    const [x, y] = [rnd(i) * W, rnd(i + 200) ** 1.5 * 330]
    stars += `<circle class="${i % 9 === 0 ? 'star' : ''}" cx="${r(x)}" cy="${r(y)}" r="${r(0.7 + rnd(i + 400) * 1.1)}" opacity="${r(0.35 + rnd(i + 600) * 0.6)}"/>`
  }
  const stops = (list) => list.map(([o, col]) => `<stop offset="${o}" stop-color="${col}"/>`).join('')
  const label = `Night over the Nile in Cairo. A developer works on a rooftop next to a cat. The city across the water is drawn from ${n(total)} GitHub contributions, one building per month.`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 50 ${W} ${H - 50}" role="img" aria-label="${label}">
<style>
@media (prefers-reduced-motion:no-preference){
.rise{animation:rise 2.6s cubic-bezier(.2,.7,.2,1) both}
.w0{animation:blink 7s 3s infinite}.w1{animation:blink 11s 5s infinite}.w2{animation:blink 9s 7s infinite}
.star{animation:blink 4s infinite}
.s0{animation:drift 7s ease-in-out infinite alternate}.s1{animation:drift 9s -4s ease-in-out infinite alternate-reverse}.s2{animation:drift 6s -2s ease-in-out infinite alternate}
.boat{animation:sail 46s ease-in-out infinite alternate}
.tail{transform-origin:146px 500px;animation:tail 3.4s ease-in-out infinite alternate}
.steam{animation:steam 3.2s ease-out infinite}
.glow,.screen{animation:screen 5s infinite}
.b0{animation:blink 6s infinite}.b1{animation:blink 8s 2s infinite}}
@keyframes rise{from{transform:translateY(${GROUND}px)}to{transform:none}}
@keyframes blink{0%,88%,100%{opacity:1}94%{opacity:.45}}
@keyframes drift{from{transform:translateX(-14px);opacity:.4}to{transform:translateX(16px);opacity:1}}
@keyframes sail{from{transform:translateX(-40px)}to{transform:translateX(330px)}}
@keyframes tail{from{transform:rotate(-7deg)}to{transform:rotate(13deg)}}
@keyframes steam{0%{opacity:0;transform:translateY(5px)}40%{opacity:.8}100%{opacity:0;transform:translateY(-9px)}}
@keyframes screen{0%,60%,100%{opacity:1}64%{opacity:.78}68%{opacity:.96}80%{opacity:.86}}
</style>
<defs>
<linearGradient id="sky" x2="0" y2="1">${stops(c.sky)}</linearGradient>
<linearGradient id="body" gradientUnits="userSpaceOnUse" x1="0" y1="110" x2="0" y2="${GROUND}">${stops([['0', c.body[0]], ['1', c.body[1]]])}</linearGradient>
<linearGradient id="nile" x2="0" y2="1">${stops([['0', c.water[0]], ['1', c.water[1]]])}</linearGradient>
<radialGradient id="glow">${`<stop offset="0" stop-color="${c.glow}" stop-opacity="${c.glowOpacity}"/><stop offset=".45" stop-color="${c.glow}" stop-opacity="${r(c.glowOpacity * 0.35)}"/><stop offset="1" stop-color="${c.glow}" stop-opacity="0"/>`}</radialGradient>
<radialGradient id="bulb"><stop offset="0" stop-color="#ffcf7d" stop-opacity=".75"/><stop offset="1" stop-color="#ffb14a" stop-opacity="0"/></radialGradient>
<radialGradient id="lap"><stop offset="0" stop-color="${c.screen}" stop-opacity=".55"/><stop offset="1" stop-color="${c.screen}" stop-opacity="0"/></radialGradient>
<linearGradient id="fade" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="m"><path fill="url(#fade)" d="M0 ${WATER}h${W}v${H - WATER}H0z"/></mask>
<clipPath id="round"><rect y="50" width="${W}" height="${H - 50}" rx="16"/></clipPath><clipPath id="land"><path d="M0-40h${W}V${GROUND}H0z"/></clipPath>
<g id="city"><g clip-path="url(#land)"><g class="rise">${art}</g></g></g>
</defs>
<g clip-path="url(#round)">
<path fill="url(#sky)" d="M0 0h${W}v${GROUND + 6}H0z"/>
<g fill="#fff">${stars}</g><g transform="translate(-300 36)"><circle cx="836" cy="112" r="92" fill="url(#bulb)" opacity=".35"/><path fill="#fff3d8" d="M850 72a40 40 0 1 0 28 62a34 34 0 1 1-28-62z"/></g>
<ellipse cx="600" cy="${GROUND}" rx="620" ry="190" fill="url(#glow)"/>
<path fill="${c.farther}" opacity=".7" d="${haze(3, GROUND, 14, 52, 30)}"/>
${pyramids(c)}${cairoTower(792, c)}
<path fill="${c.far}" d="${haze(40, GROUND, 6, 26, 22)}"/>
<use href="#city"/>
<path fill="url(#nile)" d="M0 ${WATER}h${W}v${H - WATER}H0z"/>
<g mask="url(#m)" opacity="${c.reflect}"><use href="#city" transform="matrix(1 0 0 -.42 0 ${r(WATER + GROUND * 0.42)})"/></g>
<path fill="${c.quay}" d="M0 ${GROUND}h${W}v${WATER - GROUND}H0z"/><path fill="${c.edge}" opacity=".5" d="M0 ${GROUND}h${W}v1.5H0z"/>
${water(c)}${felucca(c)}
${roof(c)}${cat(c)}${person(c)}
</g>
</svg>
`
}
