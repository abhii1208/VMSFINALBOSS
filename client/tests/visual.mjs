import puppeteer from 'puppeteer-core'
import { writeFileSync } from 'node:fs'

const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-background-networking', '--disable-extensions']
})
const bases = process.argv.slice(2)
if (bases.length !== 2) throw new Error('Pass the original and converted base URLs.')
const routes = ['/login', '/visitor-requests/new']
for (const route of routes) {
  const images = []
  for (const [index, base] of bases.entries()) {
    const page = await browser.newPage()
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
    await page.goto(base + '/login', { waitUntil: 'networkidle0' })
    if (route !== '/login') {
      await page.evaluate(() => localStorage.setItem('visitor.session', 'role-host'))
      await page.goto(base + route, { waitUntil: 'networkidle0' })
      await page.waitForSelector('#create-form')
    } else await page.waitForSelector('.login-card')
    const image = await page.screenshot({ fullPage: true })
    writeFileSync(`/private/tmp/vms-${index}-${route.split('/').pop()}.png`, image)
    images.push(image)
    await page.close()
  }
  console.log(`${route}: ${images[0].equals(images[1]) ? 'pixel-identical' : 'different'}`)
}
await browser.close()
