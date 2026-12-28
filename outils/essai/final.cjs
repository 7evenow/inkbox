// La version construite, telle qu'elle sera en ligne : on choisit, on joue, on change, sans aucune prise sur l'intérieur.
const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
  const p = await b.newPage({ viewport: { width: 800, height: 450 } })
  let erreurs = 0
  p.on('pageerror', (e) => { erreurs++; console.log('ERR', e.message.slice(0, 300)) }); p.on('console', (m) => { if (m.type() === 'error') { erreurs++; console.log('C', m.text().slice(0, 300)) } })
  await p.addInitScript(() => { Element.prototype.requestPointerLock = () => Promise.resolve() })
  const etat = () => p.evaluate(() => ({ hud: [...document.querySelector('#hud').children].map((e) => e.className + ' ' + e.children.length), aide: [...document.querySelectorAll('[data-appareil=clavier] dd')].length, choisi: document.querySelector('#accueil [data-qui][aria-pressed=true]').textContent, onglets: [...document.querySelectorAll('#siens [role=tab]')].map((o) => o.textContent).join(',') }))
  const photo = (n) => p.screenshot({ path: `/tmp/essai/fin_${n}.jpg`, type: 'jpeg', quality: 78 })
  await p.goto(process.argv[2])
  await p.waitForFunction(() => !document.querySelector('#jouer').hidden, null, { timeout: 40000, polling: 150 })
  console.log('accueil', JSON.stringify(await etat()), 'inkbox caché', await p.evaluate(() => window.inkbox === undefined))
  await p.click('#accueil [data-qui=deuxieme]'); await p.waitForSelector('.perso-deuxieme', { state: 'attached', timeout: 20000 }); await p.waitForTimeout(600); await photo('accueil')
  console.log('elle', JSON.stringify(await etat()))
  await p.click('#jouer'); await p.waitForTimeout(400)
  const jouer = async (touches) => { await p.keyboard.down('KeyW'); for (const t of touches) { await p.keyboard.down(t); await p.waitForTimeout(140); await p.keyboard.up(t); await p.waitForTimeout(160) } await p.mouse.down(); await p.waitForTimeout(120); await p.mouse.up(); await p.waitForTimeout(300) }
  const TOUCHES = ['Space', 'KeyF', 'KeyE', 'KeyG', 'KeyV', 'ShiftLeft', 'KeyX', 'ControlLeft', 'Space', 'Space']
  await jouer(TOUCHES); await photo('elle')
  await p.keyboard.up('KeyW'); await p.keyboard.press('KeyP'); await p.waitForSelector('.perso-premier', { state: 'attached', timeout: 30000 })
  console.log('premier', JSON.stringify(await etat()))
  await jouer(TOUCHES); await photo('premier')
  await p.keyboard.press('KeyP'); await p.waitForSelector('.perso-deuxieme', { state: 'attached' }); await p.waitForTimeout(500); await photo('elle2')
  console.log('elle encore', JSON.stringify(await etat()), 'erreurs', erreurs)
  await b.close()
})()
