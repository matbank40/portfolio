// npm run review -- round1 [cover bank ...]
// URL overrides the dev server. MOBILE_4G=1 limits the initial phone load.
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import sharp from 'sharp'

const [run = 'latest', ...wanted] = process.argv.slice(2)
const url = process.env.URL || 'http://localhost:4321/portfolio/'
const safe = name => typeof name === 'string' && /^[a-z0-9_-]+$/i.test(name)
if (!safe(run)) throw Error('Use a folder name with letters, digits, _ or -')
const directory = join('review', run)
await mkdir(directory, { recursive: true })
const file = name => join(directory, name)
const sizes = [{ width: 1440, height: 900 }, { width: 390, height: 844 }]
const points = [0, 25, 50, 75, 100]
const frame = (id, width, percent) => file(`${id}-${width}-${percent}.png`)
const report = { url, time: new Date().toISOString(), runs: [] }

function readRanges(ranges) {
  for (const { id, start, end } of ranges) {
    if (!safe(id) || !(0 <= start && start < end && end <= 1)) {
      throw Error('Invalid scene range: ' + JSON.stringify({ id, start, end }))
    }
  }
  const missing = wanted.filter(id => !ranges.some(r => r.id === id))
  if (missing.length) throw Error('Unknown scenes: ' + missing.join(', '))
  return ranges.filter(r => !wanted.length || wanted.includes(r.id))
}

// Use native input before __seek, including periods with no wheel events.
async function scrollTour(page, viewport, ranges, result) {
  const max = await page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight)
  if (max < 1) throw Error('The page does not scroll')
  const read = () => page.evaluate(() => Math.round(scrollY))
  await page.mouse.move(Math.round(viewport.width * .52), Math.round(viewport.height * .6))
  const stops = ranges.map(r => [r.id, (r.start + r.end) * max / 2])
  const path = [...stops, ['bottom', max], ...stops.toReversed(), ['top', 0]]
  result.maxScroll = max
  result.wheel = []
  for (const [label, target] of path) {
    const from = await read()
    const delta = Math.round(target - from)
    if (!delta) continue
    const slow = Math.sign(delta) * Math.min(60, Math.floor(Math.abs(delta) / 5))
    for (let i = 0; i < 3; i++) {
      await page.mouse.wheel(0, slow)
      await page.waitForTimeout(45)
    }
    const during = await read()
    await page.mouse.wheel(0, delta - slow * 3)
    await page.waitForTimeout(200)
    const edge = label === 'bottom' || label === 'top'
    // A smoothing library can cap large deltas or take a few frames to settle.
    for (let attempt = 0; attempt < 5; attempt++) {
      const gap = Math.round(target - await read())
      if (Math.abs(gap) <= (edge ? 2 : viewport.height * .12)) break
      await page.waitForTimeout(150)
      const rest = Math.round(target - await read())
      if (Math.abs(rest) >= Math.abs(gap) * .9) await page.mouse.wheel(0, rest)
    }
    const to = await read()
    result.wheel.push({ label, from, during, target: Math.round(target), to })
    if ((to - from) * delta <= 0 || (edge && Math.abs(target - to) > 2)) {
      result.errors.push(`Wheel ${label}: ${from} → ${to}, expected ${Math.round(target)}`)
    }
  }
}

// A changing scroll offset alone is not proof that the camera is moving.
async function checkMotion(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('.next[data-go]').waitFor({ timeout: 3000 })
  await page.mouse.wheel(0, 120)
  await page.waitForFunction(() => document.querySelector('.intro').style.opacity < .99,
    undefined, { timeout: 3000 })
  await page.keyboard.press('Home')
  await page.waitForFunction(() => scrollY === 0)
  await page.locator('#contents').click()
  await page.locator('#motion').click()
  await page.locator('.enable').waitFor({ timeout: 3000 })
  await page.keyboard.press('PageDown')
  await page.locator('.label').waitFor({ timeout: 3000 })
  await page.keyboard.press('Home')
  await page.locator('.enable').click()
  await page.mouse.wheel(0, 120)
  await page.waitForFunction(() => {
    const intro = document.querySelector('.intro')
    return scrollY > 0 && Number(intro.style.opacity) < .99
  }, undefined, { timeout: 3000 })
  await page.keyboard.press('Home')
  await page.locator('.next[data-go]').waitFor({ timeout: 3000 })
  await page.reload()
  await page.locator('.next[data-go]').waitFor({ timeout: 5000 })
}

async function inspect(browser, viewport) {
  const phone = viewport.width === 390
  const throttled = phone && process.env.MOBILE_4G === '1'
  const page = await browser.newPage({ viewport, locale: 'ru-RU', isMobile: phone, hasTouch: phone })
  const result = { ...viewport, throttled, errors: [], warnings: [], captures: [] }
  report.runs.push(result)
  page.on('pageerror', e => result.errors.push(e.message))
  page.on('console', msg => {
    if (msg.type() === 'error') result.errors.push(msg.text())
    if (msg.type() === 'warning') result.warnings.push(msg.text())
  })
  page.on('response', r => {
    if (r.status() >= 400) result.errors.push(r.status() + ' ' + r.url())
  })
  page.on('requestfailed', r => result.errors.push(r.failure()?.errorText + ' ' + r.url()))
  const session = await page.context().newCDPSession(page)
  async function network(limit) {
    await session.send('Network.emulateNetworkConditions', {
      offline: false, latency: limit ? 100 : 0,
      downloadThroughput: limit ? 500000 : -1, uploadThroughput: limit ? 250000 : -1,
    })
  }
  try {
    if (throttled) await network(true)
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => typeof window.__seek === 'function' && window.__ranges?.length)
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.waitForLoadState('load')
    await page.waitForFunction(
      () => performance.getEntriesByName('first-contentful-paint').length > 0,
      undefined, { timeout: 2500 },
    ).catch(error => { if (error.name !== 'TimeoutError') throw error })
    await page.waitForTimeout(300)
    result.initial = await page.evaluate(() => {
      const entries = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
      const total = field => entries.reduce((sum, entry) => sum + entry[field], 0)
      return {
        fcpMs: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null,
        transferBytes: total('transferSize'), encodedBytes: total('encodedBodySize'),
        decodedBytes: total('decodedBodySize'),
        resources: entries.map(e => ({ name: new URL(e.name).pathname, bytes: e.transferSize })),
        horizontalOverflow: document.documentElement.scrollWidth - innerWidth,
        links: [...new Set([...document.links].map(a => a.href))],
      }
    })
    if (throttled) await network(false)
    const { fcpMs, transferBytes, horizontalOverflow } = result.initial
    console.log(`${viewport.width}px: FCP ${fcpMs} ms, ${transferBytes} bytes before scrolling`)
    if (horizontalOverflow > 1) result.errors.push('Horizontal overflow: ' + horizontalOverflow)
    if (!fcpMs || fcpMs > 2500) result.warnings.push('Check first paint on the production build')
    if (transferBytes > 4000000) result.warnings.push('Initial transfer exceeds 4 MB')
    const all = await page.evaluate(() => window.__ranges.map(({ id, start, end }) => ({ id, start, end })))
    result.ranges = readRanges(all)
    await checkMotion(page)
    await scrollTour(page, viewport, result.ranges, result)
    for (const { id, start, end } of result.ranges) {
      for (const p of points) {
        const progress = p === 100 ? end : start + (end - start) * p / 100
        await page.evaluate(async value => {
          await window.__seek(value)
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        }, progress)
        const path = frame(id, viewport.width, p)
        await page.screenshot({ path, caret: 'hide' })
        result.captures.push({ path, progress })
      }
      console.log(viewport.width, id, '✓')
    }
  } finally {
    await page.close()
    for (const error of result.errors) console.error(error)
    if (result.errors.length) process.exitCode = 1
  }
}

const blank = (width, height) => sharp({ create: { width, height, channels: 3, background: '#2a2a29' } })
function label(text, left, top) {
  const input = Buffer.from(`<svg width="320" height="28" xmlns="http://www.w3.org/2000/svg"><text x="0" y="20" font-size="15" font-family="sans-serif" fill="#ffffff">${text}</text></svg>`)
  return { input, left, top }
}
async function tile(id, p, left, top, compact = false) {
  const input = await sharp(frame(id, compact ? 390 : 1440, p))
    .resize(compact ? { height: 330 } : { width: 320 }).png().toBuffer()
  return { input, left, top }
}

async function sheets(ids) {
  const overview = []
  for (const [i, id] of ids.entries()) {
    const columns = []
    for (const [j, percent] of points.entries()) {
      const x = j * 328
      columns.push(label(id + '  /  ' + percent + '%', x, 0),
        await tile(id, percent, x, 32), await tile(id, percent, x + 84, 240, true))
    }
    await blank(1632, 570).composite(columns).png().toFile(file(id + '.png'))
    const l = i % 2 * 494, y = Math.floor(i / 2) * 375
    overview.push(label(id, l, y), await tile(id, 50, l, y + 32), await tile(id, 50, l + 328, y + 32, true))
  }
  await blank(988, Math.ceil(ids.length / 2) * 375).composite(overview).png().toFile(file('overview.png'))
}

const browser = await chromium.launch({ channel: 'chromium' })
try {
  for (const viewport of sizes) await inspect(browser, viewport)
  await sheets(report.runs[0].ranges.map(r => r.id))
  console.log(directory)
} finally {
  await browser.close()
  await writeFile(file('report.json'), JSON.stringify(report, null, 2) + '\n')
}
