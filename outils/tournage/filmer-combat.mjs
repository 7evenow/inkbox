/** Filme un coup ou une réaction, de côté, elle et lui dans l'image : `SORTIE=dossier node filmer-combat.mjs [scène ...]`. Une planche par scène, et le film avec `FILM=1`. `ENTRE=0.8,1.4` : la planche entre ces deux instants. `CASE=2` : des vignettes deux fois plus grandes. `RECUL` : la caméra de côté à tant de mètres. `UNE_SUR` : une image sur tant. `ELLE=1` : centré sur elle, et eux l'attendent. `VUE` : l'angle, en degrés. `VRAIE=1` : la caméra du jeu. `HAUT=1` : sa hauteur et la main qui le tient. `TEMPS=1` : ce que coûte chaque image au processeur. */
import fs from 'node:fs'
import { servir, ouvrir, mediabunny } from './commun.mjs'
const SORTIE = process.env.SORTIE ?? 'films'
const s = await servir(), { b, p, erreurs } = await ouvrir(s.url, { taille: { width: 960, height: 720 } })
try {
  await p.context().route('**/__mb.mjs', (r) => r.fulfill({ contentType: 'text/javascript', body: mediabunny() }))
  await p.addInitScript(() => { window.AudioContext = class { constructor() { throw new Error('muet') } } })
  await p.evaluate(() => localStorage.setItem('inkbox.perso', 'deuxieme'))
  await p.reload(); await p.waitForFunction(() => window.inkbox?.partie.invite, null, { timeout: 60000, polling: 100 })
  await p.click('#jouer')
  const r = await p.evaluate(async ({ noms, HEURE, UNE_SUR, VUE, ELLE, FILM, VRAIE, QUI, HAUT, TEMPS, RECUL, CASE, ENTRE }) => {
    const MB = await import('/__mb.mjs'), { partie: P } = window.inkbox, J = P.jeu
    window.requestAnimationFrame = () => 0; await new Promise((o) => setTimeout(o, 300))
    const COLS = Math.floor(7 / CASE); const toile = document.querySelector('#toile'), { combat } = J.pouvoirs, tous = J.adversaires.mannequins, lui = tous[QUI]
    const vise = (t, ...quand) => quand.some((d) => t >= d && t < d + 0.06), spam = (t) => Math.floor(t * 60) % 6 < 3
    /** Un coup direct, sans elle. `d` : vers où il est poussé. Il regarde vers -z : (0, 1) le prend de face. */
    const coup = (effet, d, arret = 0.06, loin = 3) => [0.9, 0.05, 0.85, (t) => { if (la.une(t, 0.1)) lui.recevoir(effet, d[0], d[1], arret, 0.6); return '' }, loin, 0, true]
    const en = (reaction, miroir = false, pousse = 3) => ({ genre: 'encaisse', reaction, miroir, pousse })
    const monter = (t, d = 0.1) => { if (la.une(t, d)) { lui.recevoir({ genre: 'suspend', plie: false, pousse: 0.5, monte: 2.2, tourne: false }, 0, 1, 0.05, 1.2); J.corps.placer(lui.x, lui.y + 1.6, lui.z - 1.1, 0); J.corps.auSol = false; J.corps.vy = 5 } }
    // [durée, début et fin de la planche, touches(t), elle est à cette distance de lui]
    const SC = {
      'face': coup(en('visage'), [0, 1]), 'dos': coup(en('visage'), [0, -1]), 'gauche': coup(en('visage'), [-1, 0]), 'droite': coup(en('visage'), [1, 0]),
      'crochet': coup(en('côté'), [0, 1]), 'crochet-gauche': coup(en('côté', true), [0, 1]), 'ventre': coup(en('ventre'), [0, 1]), 'petit': coup(en('secousse'), [0, 1], 0.03), 'fort': coup(en('fort', false, 6), [0, 1], 0.1),
      'air': [2.2, 0, 1.9, (t) => { const r = { genre: 'suspend', plie: false, pousse: 0.5, monte: 0.3, tourne: false }; if (la.une(t, 0.1)) lui.recevoir({ ...r, monte: 1.4 }, 0, 1, 0.05, 0.6); if (la.une(t, 0.5)) lui.recevoir({ ...r, plie: true }, 0, 1, 0.05, 0.6); if (la.une(t, 0.9)) lui.recevoir({ ...r, tourne: true }, 0, 1, 0.05, 0.6); return '' }, 3, 0, true],
      'releve-dos': [4, 0.1, 3.3, (t) => { if (la.une(t, 0.1)) lui.recevoir({ genre: 'projette', plie: false, pousse: 5, monte: 4, releve: true }, 0, 1, 0.08, 0); return '' }, 3, 0, true],
      'releve-ventre': [4, 0.1, 3.3, (t) => { if (la.une(t, 0.1)) lui.recevoir({ genre: 'projette', plie: false, pousse: 5, monte: 4, releve: true }, 0, -1, 0.08, 0); return '' }, 3, 0, true],
      'carre': [2, 0.2, 1.9, (t) => (t > 0.3 && t < 1.6 && spam(t) ? 'poings' : ''), 1.5],
      // Ses trois gestes : Triangle bref puis R1 et Carré, Triangle gardé, Carré gardé puis Carré.
      'triangle-bref': [2.6, 0.1, 2.4, (t) => { monter(t); return vise(t, 0.3, 0.75) ? 'poings' : vise(t, 1.1) ? 'pieds' : vise(t, 1.55) ? 'propulsion' : t > 1.75 && spam(t) ? 'poings' : '' }, 1.5],
      'triangle-bref-fin': [2.6, 0.1, 2, (t) => { monter(t); if (t > 0.5) lui.vie = Math.min(lui.vie, 0); return vise(t, 0.3) ? 'poings' : vise(t, 0.75) ? 'pieds' : '' }, 1.5],
      'triangle-garde': [3, 0.1, 2.4, (t) => { monter(t); return vise(t, 0.3) ? 'poings' : t > 0.7 && t < 1.4 ? 'pieds' : '' }, 1.5],
      'uppercut': [2.8, 0.2, 2.4, (t) => (t > 0.3 && t < 0.75 ? 'poings' : t > 0.95 && t < 2.1 && spam(t) ? 'poings' : ''), 1.4],
      'impact': [3, 0.4, 2.2, (t) => (t > 0.25 && t < 0.6 ? 'contre' + (t > 0.3 ? ' poings' : '') : ''), 2.2, -4],
      'canon': [3, 0.4, 2.2, (t) => (t > 0.25 && t < 0.6 ? 'contre' + (t > 0.3 ? ' pieds' : '') : ''), 6, -4],
      'canon-air': [3, 0.4, 2.2, (t) => { if (la.une(t, 0.1)) { J.corps.y += 5; J.corps.auSol = false; J.corps.vy = 3 } return t > 0.25 && t < 0.6 ? 'contre' + (t > 0.3 ? ' pieds' : '') : '' }, 6],
      'deflagration': [3, 0.4, 2.2, (t) => (t > 0.25 && t < 0.6 ? 'contre' + (t > 0.3 ? ' glisse' : '') : ''), 1.6, 5],
    }
    const bilan = {}, la = { faits: new Set(), une: (t, d) => t >= d && !la.faits.has(d) && !!la.faits.add(d) }
    const vide = () => ({ gardees: new Set(), actions: [], enMain: 'clavier', x: 0, y: 0, lacet: 0, tangage: 0 })
    if (HEURE) P.reglages.ambiance.heure = HEURE; P.reglages.ambiance.meteo = 1
    P.reglages.adversaires.attaque = 0; P.reglages.adversaires.parade = 0
    const chezLui = { ...lui.depart }
    for (const nom of noms.length ? noms : Object.keys(SC)) {
      const [duree_, de_, a_, touches, loin, autour = 0, seul = false] = SC[nom], [de, a] = ENTRE ?? [de_, a_], duree = Math.max(duree_, a + 0.1)
      la.faits.clear(); la.faits.add = Set.prototype.add
      const { x, y = 0, z } = chezLui, eux = [lui, ...tous.filter((m) => m !== lui && m.humain && !m.absent)].slice(0, 1 + Math.abs(autour))
      J.vie.revenir(); J.adversaires.menace.revenir(); J.lancer('course'); combat.oublier(); J.corps.placer(x, y, z - loin, 0); P.camera.lacet = 0.5; P.camera.tangage = -0.1
      for (const m of tous) if (!eux.includes(m) && !m.absent) m.disparaitre()
      eux.forEach((m, i) => { const c = (i * 2 * Math.PI) / eux.length; if (autour < 0) m.demenager(x + (i ? (i % 2 ? 0.55 : -0.6) : 0), y, z + i * 1.9, Math.PI); else m.demenager(autour ? x + Math.sin(c) * (i % 2 ? 3.2 : 1) * loin : x, y, autour ? z - loin + Math.cos(c) * (i % 2 ? 3.2 : 1) * loin : z, c + Math.PI); m.depart = { ...m.depart, groupe: chezLui.groupe }; m.vie = 11 })
      for (let i = 0; i < 20; i++) { for (const m of eux) { if (m.humeur === 'fuit') m.prendre('traine'); m.allure = null } P.avancer(1 / 60, vide()) }
      const film = Object.assign(document.createElement('canvas'), { width: 960, height: 720 }), c = film.getContext('2d', { alpha: false })
      let out = null, video = null
      if (FILM) { out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new MB.BufferTarget() }); video = new MB.CanvasSource(film, { codec: 'avc', bitrate: 5e6, keyFrameInterval: 2 }); out.addVideoTrack(video, { frameRate: 60 }); await out.start() }
      const vig = [], dits = [], temps = []; let gardee = '', dit = ''
      for (let i = 0; i < duree * 60; i++) {
        const t = i / 60, touche = touches(t) ?? '', d = vide()
        for (const une of touche.split(' ').filter(Boolean)) { if (!gardee.split(' ').includes(une)) J.presser(une); d.gardees.add(une) } gardee = touche
        for (const m of eux) { if (m.humeur === 'fuit') m.prendre('traine'); m.allure = null; if (t < (ELLE ? 0.45 : 0.1)) Object.assign(m, { x: m.depart.x, z: m.depart.z, cap: m.depart.cap * Math.PI / 180 }) }
        if (t < 0.1) J.corps.placer(x, y, z - loin, 0)
        const debut = performance.now()
        P.avancer(1 / 60, d)
        if (TEMPS) { P.dessiner(); temps.push(performance.now() - debut) }
        const v = P.vue, o = P.camera.oeil, l = v.mannequins[QUI]
        const m_ = ELLE ? 0 : seul ? 1 : 0.5, mx = v.x + (l.x - v.x) * m_, my = v.y + (l.y - v.y) * m_, mz = v.z + (l.z - v.z) * m_, ecart = Math.min(9, Math.hypot(v.x - l.x, v.y - l.y, v.z - l.z))
        if (!VRAIE) { o.fov = 22; const r = RECUL ? RECUL : ELLE ? 8 : seul ? 6 : 6.4 + ecart * 1.5, an = VUE * Math.PI / 180; o.position.set(mx + Math.cos(an) * r, my + 1.3, mz + Math.sin(an) * r); o.lookAt(mx, my + 0.9, mz); o.updateProjectionMatrix() }
        const etat = `${v.mouvement}${combat.frappe ? ' · ' + combat.frappe.coup.nom : ''} | ${l.etat} ${l.etat === 'encaisse' ? l.pris + ' ' + l.reaction : ''}`
        if (etat !== dit) { dit = etat; dits.push(`${t.toFixed(2)} ${etat} (écart ${ecart.toFixed(1)}, lui à ${(l.y - y).toFixed(1)}, elle à ${(v.y - y).toFixed(1)})`) }
        if (HAUT && i % 6 === 0) { const q = P.mannequins.corps[QUI].perso, w = q.os('bassin').matrixWorld.elements; dits.push(`   ${t.toFixed(2)} jeu ${(l.y - y).toFixed(2)} bassin ${(w[13] - y).toFixed(2)} local ${q.os('bassin').position.y.toFixed(2)} sa main au col ${((a, b) => [0, 1, 2].map((n) => (a[12 + n] - b[12 + n]).toFixed(2)))(P.enJeu.presence.parties.corps.os('mainG').matrixWorld.elements, q.os('cou').matrixWorld.elements)}`) }
        const montre = t >= de && t <= a && i % UNE_SUR === 0
        if (!FILM && !montre) continue
        P.dessiner(); c.drawImage(toile, 0, 0, 960, 720)
        if (FILM) await video.add(t, 1 / 60)
        if (montre) { const m = Object.assign(document.createElement('canvas'), { width: 300 * CASE, height: 260 * CASE }), g = m.getContext('2d'); g.drawImage(film, 120, 48, 720, 624, 0, 0, 300 * CASE, 260 * CASE); g.fillStyle = '#fff'; g.font = '14px sans-serif'; g.fillText(t.toFixed(2), 6, 16); vig.push(m) }
      }
      if (TEMPS) { temps.sort((a, b) => a - b); dits.push(`   calcul par image : milieu ${temps[temps.length >> 1].toFixed(1)} ms, 99 % sous ${temps[Math.floor(temps.length * 0.99)].toFixed(1)} ms, pire ${temps.at(-1).toFixed(1)} ms`) }
      if (out) await out.finalize()
      const pl = Object.assign(document.createElement('canvas'), { width: 300 * CASE * COLS, height: 260 * CASE * Math.ceil(vig.length / COLS) }), g = pl.getContext('2d'); vig.forEach((m, k) => g.drawImage(m, (k % COLS) * 300 * CASE, Math.floor(k / COLS) * 260 * CASE))
      let bin = ''; if (out) { const u8 = new Uint8Array(out.target.buffer); for (let k = 0; k < u8.length; k += 32768) bin += String.fromCharCode(...u8.subarray(k, k + 32768)) }
      la.toutes = [...(la.toutes ?? []), [nom, vig]]
      bilan[nom] = { dits, mp4: btoa(bin), planche: pl.toDataURL('image/jpeg', 0.85).split(',')[1] }
    }
    // Toutes les scènes sur une même planche, une ligne chacune.
    const H = Math.max(...la.toutes.map(([, v]) => v.length)), tout = Object.assign(document.createElement('canvas'), { width: 200 * H, height: 200 * la.toutes.length }), q = tout.getContext('2d')
    la.toutes.forEach(([nom, v], i) => { v.forEach((m, k) => q.drawImage(m, 20 * CASE, 0, 260 * CASE, 260 * CASE, k * 200, i * 200, 200, 200)); q.fillStyle = '#ff0'; q.font = '16px sans-serif'; q.fillText(nom, 4, i * 200 + 194) })
    bilan.toutes = { dits: [], mp4: '', planche: tout.toDataURL('image/jpeg', 0.85).split(',')[1] }
    return bilan
  }, { noms: process.argv.slice(2), HEURE: Number(process.env.HEURE ?? 2), UNE_SUR: Number(process.env.UNE_SUR ?? 3), VUE: Number(process.env.VUE ?? 0), ELLE: process.env.ELLE === '1', FILM: process.env.FILM === '1', VRAIE: process.env.VRAIE === '1', HAUT: process.env.HAUT === '1', TEMPS: process.env.TEMPS === '1', ENTRE: process.env.ENTRE?.split(',').map(Number), CASE: Number(process.env.CASE ?? 1), RECUL: Number(process.env.RECUL ?? 0), QUI: Number(process.env.QUI ?? 57) })
  fs.mkdirSync(SORTIE, { recursive: true })
  for (const [n, { mp4, planche, dits }] of Object.entries(r)) { console.log(`== ${n}\n${dits.join('\n')}`); if (mp4) fs.writeFileSync(`${SORTIE}/${n}.mp4`, Buffer.from(mp4, 'base64')); fs.writeFileSync(`${SORTIE}/${n}.jpg`, Buffer.from(planche, 'base64')) }
  if (erreurs.length) console.log('erreurs', erreurs.slice(0, 5))
} finally { await b.close(); await s.fermer() }
