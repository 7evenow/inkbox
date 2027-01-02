/** Ouvre une version servie, entre en jeu, court, et dit si tout va bien : `node essayer.mjs http://127.0.0.1:5245 capture.png`. */
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage({ viewport: { width: 1600, height: 900 } }), erreurs = []
p.on('pageerror', (e) => erreurs.push(String(e))); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()))
await p.addInitScript(() => localStorage.setItem('inkbox.perso', 'deuxieme'))
await p.goto(process.argv[2]); await p.waitForFunction(() => window.inkbox?.partie.invite, null, { timeout: 60000 })
await p.click('#jouer'); await p.waitForTimeout(1500); await p.keyboard.down('KeyW'); await p.waitForTimeout(1500)
const n = await p.evaluate(() => new Promise((o) => { let n = 0; const t = performance.now(), f = () => { n++; performance.now() - t > 2000 ? o(n / 2) : requestAnimationFrame(f) }; f() }))
await p.screenshot({ path: process.argv[3] }); console.log('images par seconde', n, 'erreurs', erreurs); await b.close()
