/** Filme d'un geste à l'autre : `SORTIE=dossier node filmer-passages.mjs [nom ...]`. Une planche par passage, une image sur `UNE_SUR` (2), et le film entier. `VRAIE=1` : vu de la vraie caméra du jeu. */
import fs from 'node:fs'
import { servir, ouvrir, carte, mediabunny } from './commun.mjs'
const SORTIE = process.env.SORTIE ?? 'films'
const s = await servir(), { b, p, erreurs } = await ouvrir(s.url, { taille: { width: 960, height: 720 } })
try {
  await p.context().route('**/__mb.mjs', (r) => r.fulfill({ contentType: 'text/javascript', body: mediabunny() }))
  await p.addInitScript(() => { window.AudioContext = class { constructor() { throw new Error('muet') } } })
  await p.evaluate((qui) => localStorage.setItem('inkbox.perso', qui), process.env.PERSO ?? 'deuxieme')
  await p.reload(); await p.waitForFunction(() => window.inkbox?.partie.invite, null, { timeout: 60000, polling: 100 })
  await p.click('#jouer'); console.log(await carte(p))
  const r = await p.evaluate(async ({ noms, UNE_SUR, POSE, DEBOUT, BAS, JEU, HEURE }) => {
    const MB = await import('/__mb.mjs'), { partie: P } = window.inkbox, J = P.jeu
    window.requestAnimationFrame = () => 0; await new Promise((o) => setTimeout(o, 300))
    const toile = document.querySelector('#toile'), G = (P.presence ?? P.enJeu.presence).parties.gestes
    // [durée, début et fin de la planche, ordres(t) : cap en degrés, force, touches gardées].
    // En l'air : 80 m au-dessus de la rue. Le regard dit où elle vole : [cap, force, touche, regard vers le haut].
    const SC = {
      'vol-arret': [3, 0.25, 2.6, (t) => [0, 1, t > 0.3 && t < 1.6 ? 'charge' : '', 0], 80],
      'vol-virage': [3, 0.9, 2.4, (t) => [t < 1 ? 0 : t < 1.7 ? 75 : -40, 1, t > 0.2 ? 'charge' : '', 0], 80],
      'vol-plonge': [3.2, 0.9, 3.1, (t) => [0, 1, t > 0.2 && t < 2.6 ? 'charge' : '', t < 1 ? 0 : t < 1.8 ? 0.9 : -0.9], 80],
      'vrille-rattrape': [1.8, 0.8, 1.55, (t) => [0, 1, t > 0.8 ? 'charge' : '', 0], 80],
      'vrille-rattrape-face': [1.8, 0.8, 1.55, (t) => [0, 1, t > 0.8 ? 'charge' : '', 0], 80],
      // Vol lâché en montant : rien de demandé ; un piqué puis le regard levé ; l'élan retenu des paumes ; un virage.
      'chute-plat': [5.4, 1.9, 5.3, (t) => [0, 1, t > 0.2 && t < 1.1 ? 'charge' : '', t < 1.1 ? 0.6 : 0], 40],
      'chute-plat-face': [5.4, 2.9, 5.3, (t) => [0, 1, t > 0.2 && t < 1.1 ? 'charge' : '', t < 1.1 ? 0.6 : 0], 40],
      'chute-pique': [5.4, 1.9, 5.3, (t) => [0, 1, t > 0.2 && t < 1.1 ? 'charge' : '', t < 1.1 ? 0.6 : t < 2.6 ? 0 : t < 3.9 ? -0.7 : 0.3], 50],
      'chute-frein': [5.4, 1.9, 5.3, (t) => [t < 2.9 ? 0 : 180, 1, t > 0.2 && t < 1.1 ? 'charge' : '', t < 1.1 ? 0.6 : 0], 40],
      'chute-toit': [4.2, 0, 4.1, () => [0, 1, '', 0], 32],
      'chute-salto': [5.4, 1.2, 5.3, (t) => [0, 1, t > 0.2 && t < 1.3 ? 'charge' : '', t < 0.4 ? 0.6 : t < 1.3 ? 1.2 : 0], 40],
      'vrille-r1': [2, 0.45, 1.5, (t) => [0, 1, t > 0.5 && t < 0.55 ? 'propulsion' : '', 0], 80],
      'propulsion-air': [2, 0.45, 1.6, (t) => [0, 1, t > 0.5 && t < 0.55 ? 'propulsion' : '', 0.3], 80],
      'propulsion-arriere': [2, 0.45, 1.6, (t) => [t < 0.5 ? 0 : 180, 1, t > 0.5 && t < 0.55 ? 'propulsion' : '', 0], 80],
      'mur': [3, 0.9, 2.3, () => [0, 0.28], 0, true],
      'mur-course': [1.6, 0.05, 1.4, () => [0, 1], 0, true],
      'repos': [12, 2, 11.9, () => [0, 0]],
      'virage-serre': [2.6, 1.95, 2.5, (t) => [t < 2 ? 0 : (t - 2) * 260, 1]],
      'saut-place': [2, 0.2, 1.4, (t) => [0, 0, t >= 0.2 && t < 0.25 ? 'saut' : '']],
      'saut-course': [2.4, 0.95, 1.9, (t) => [0, 1, t >= 1 && t < 1.05 ? 'saut' : '']],
      'super-saut-place': [5, 0.9, 4.4, (t) => [0, 0, t >= 0.1 && t < 1 ? 'saut' : '']],
      'chute': [1.9, 0.35, 1.25, () => [0, 0], 8],
      'chute-face': [2.6, 0.1, 2.5, () => [0, 0], 60],
      'charge-place': [2.4, 0.1, 1.5, (t) => [0, 0, t >= 0.1 && t < 1.1 ? 'saut' : '']],
      'charge-place-face': [2.4, 0.1, 1.9, (t) => [0, 0, t >= 0.1 && t < 1.1 ? 'saut' : '']],
      'saut-place-face': [2, 0.45, 0.95, (t) => [0, 0, t >= 0.2 && t < 0.25 ? 'saut' : '']],
      'saut-lance-face': [2, 1, 1.6, (t) => [0, 1, t >= 1 && t < 1.05 ? 'saut' : '']],
      'saut-lance-dos': [2, 1, 1.6, (t) => [0, 1, t >= 1 && t < 1.05 ? 'saut' : '']],
      'super-monte-face': [3, 1, 2, (t) => [0, 1, t >= 0.1 && t < 1 ? 'saut' : '']],
      'super-monte-dos': [3, 1, 2, (t) => [0, 1, t >= 0.1 && t < 1 ? 'saut' : '']],
      'super-place-face': [3, 1, 2, (t) => [0, 0, t >= 0.1 && t < 1 ? 'saut' : '']],
      'releve-face': [5, 1.9, 4.9, () => [0, 0], 60],
      'attente-face': [17, 4, 16.9, () => [0, 0], 60],
      'souffle': [8, 5, 7.9, (t) => [0, t < 3.6 ? 1 : 0]],
      'course': [1.6, 0.85, 1.38, () => [0, 1]],
      'sprint': [3, 2.45, 2.98, () => [0, 1]],
      'trot': [2, 1.3, 1.95, () => [0, 0.55]],
      'depart': [1, 0.05, 0.6, (t) => [0, t < 0.1 ? 0 : 1]],
      'arret': [2.6, 0.95, 1.75, (t) => [0, t < 1 ? 1 : 0]],
      'petit-coup': [1.4, 0.0, 0.8, (t) => [0, t < 0.2 ? 1 : 0]],
      'demi-tour': [2.2, 0.95, 1.65, (t) => [t < 1 ? 0 : 180, 1]],
      'virage': [2, 0.95, 1.6, (t) => [t < 1 ? 0 : 90, 1]],
      'demi-tour-arrete': [1.2, 0.0, 0.7, (t) => [180, t < 0.1 ? 0 : 0.2]],
      'glissade': [2.4, 0.95, 1.7, (t) => [0, 1, t >= 1 && t < 1.05 ? 'glisse' : '']],
      'roulade': [1.9, 0.3, 1.65, (t) => [0, 1], 5],
      'roulade-face': [1.9, 0.3, 1.65, (t) => [0, 1], 5],
      'chute-longue': [2.6, 0.1, 2.5, () => [0, 0], 60],
      'chute-longue-face': [2.6, 0.1, 2.5, () => [0, 0], 60],
      'super-saut-course': [6, 4.55, 5.2, (t) => [0, 1, t >= 1 && t < 2 ? 'saut' : '']],
      // Ramassée en charge, puis l'explosion ; le vol lâché en montant ; la poussée des mains sur un rebord.
      'charge-saut': [3, 1, 2.35, (t) => [0, 1, (t >= 0.3 && t < 1.75 ? 'charge' : '') + (t >= 1.05 && t < 1.7 ? ' saut' : ''), 0]],
      'charge-saut-haut': [5, 2.4, 4.9, (t) => [0, 1, (t >= 0.3 && t < 1.75 ? 'charge' : '') + (t >= 1.05 && t < 1.7 ? ' saut' : ''), 0]],
      // Petits coups de R2 après un saut ; et la longue chute d'un saut chargé, de face.
      'vol-petits-coups': [3.4, 0.5, 2.9, (t) => [0, 1, t >= 0.5 && t < 0.55 ? 'saut' : t > 0.75 && t < 2.6 && (t - 0.75) % 0.3 < 0.1 ? 'charge' : '', 0]],
      // Un vol tenu, lâché, repris ; puis tapoté.
      'vol-lache-reprend': [4.4, 0.9, 4.3, (t) => [0, 1, (t > 0.2 && t < 1.2) || (t > 1.5 && t < 2.2) || (t > 2.2 && t % 0.3 < 0.12) ? 'charge' : '', 0], 30],
      'vol-petits-coups-spam': [2.4, 0.3, 2.3, (t) => [0, 1, t > 0.3 && (t - 0.3) % 0.16 < 0.08 ? 'charge' : '', 0], 40],
      'vol-petits-coups-face': [2.4, 0.2, 2.3, (t) => [0, 1, t > 0.3 && (t - 0.3) % 0.3 < 0.1 ? 'charge' : '', 0], 40],
      'super-saut-face': [5, 1.2, 4.9, (t) => [0, 1, t >= 0.1 && t < 1 ? 'saut' : '']],
      'piquer': [8.2, 3.6, 8.1, (t) => [0, 1, t > 0.2 && t < 1.5 ? 'charge' : '', t < 0.8 ? 0 : 0.6], 60],
      'piquer-face': [8.2, 3.6, 8.1, (t) => [0, 1, t > 0.2 && t < 1.5 ? 'charge' : '', t < 0.8 ? 0 : 0.6], 60],
      'plongeon-debout': [8.6, 6.6, 8.4, (t) => [0, t < 1.6 ? 1 : 0, t > 0.2 && t < 1.5 ? 'charge' : '', t < 0.8 ? 0 : 0.6], 60],
      'plongeon-sol': [8.2, 7.1, 8.05, (t) => [0, 1, t > 0.2 && t < 1.5 ? 'charge' : '', t < 0.8 ? 0 : 0.6], 60],
      'vol-monte-lache': [7, 2.7, 6.4, (t) => [0, 1, t > 0.2 && t < 1.5 ? 'charge' : '', t < 0.8 ? 0 : 0.6], 60],
      'rebord': [2.6, 0.1, 1.6, (t) => [0, 1, (t >= 0.1 && t < 0.15 ? 'propulsion' : '') + (pret() ? ' saut' : ''), la.hausse], 0, false, true],
      'rebord-passe': [2.2, 0.1, 1.5, (t) => [0, 1, t >= 0.1 && t < 0.15 ? 'propulsion' : '', la.hausse], 0, false, true],
      'rebord-passe-face': [2.2, 0.1, 1.5, (t) => [0, 1, t >= 0.1 && t < 0.15 ? 'propulsion' : '', la.hausse], 0, false, true],
      'rebord-cote': [2.6, 0.1, 1.6, (t) => [0, 1, (t >= 0.1 && t < 0.15 ? 'propulsion' : '') + (t > 0.25 && t < 0.3 ? ' saut' : ''), la.hausse, t > 0.2 ? 45 : 0], 0, false, true],
      // Ses six renvois : ce qu'elle fait à l'arrivée et à la sortie choisit. Les deux derniers nombres la placent : à combien du bord, et à quelle hauteur de lui.
      'renvoi-pieds': [1.9, 0.1, 1.5, (t) => [0, 1, R1(t), la.hausse], 0, false, true, 11, 6],
      'renvoi-main': [1.9, 0.1, 1.5, (t) => [0, 1, R1(t), la.hausse, t > 0.2 ? 75 : 0], 0, false, true],
      'renvoi-demi-tour': [1.9, 0.1, 1.5, (t) => [0, 1, R1(t), la.hausse, t > 0.2 ? 180 : 0], 0, false, true],
      'renvoi-ciel': [2.2, 0.7, 1.6, (t) => [0, 1, (t >= 0.1 && t < 0.15 ? 'propulsion' : '') + (garde() ? ' saut' : ''), la.hausse], 0, false, true],
      'r1-frein': [1.9, 0.7, 1.6, (t) => [0, 0, t >= 0.1 && t < 0.15 ? 'propulsion' : '', la.hausse], 0, false, true],
      'renvoi-foulee': [1.7, 0.1, 1.2, (t) => [0, 1, R1(t), la.hausse], 0, false, true, 6, -0.3],
      // Le joystick à l'opposé, sans Espace : elle se pose sur le bord.
      'r1-oppose': [2.4, 0.1, 2.3, (t) => [0, 1, t >= 0.1 && t < 0.15 ? 'propulsion' : '', la.hausse, t > 0.3 ? 180 : 0], 0, false, true],
      // Le même R1 depuis la rue : arrêtée, puis en courant.
      'r1-arret': [1.4, 0, 1, (t) => [0, 0, t >= 0.1 && t < 0.15 ? 'propulsion' : '', la.hausse], 0, false, true],
      // Ses six départs.
      'depart-arret': [1.4, 0, 1, (t) => [0, 0, R1(t), 0.1]],
      'depart-course': [2, 0.9, 1.7, (t) => [0, 1, t >= 1 && t < 1.05 ? 'propulsion' : '', 0.1]],
      // Ses esquives : au sol à l'arrêt, en courant, puis en plein vol. À gauche, à droite, devant, derrière.
      'esquive-place': [4.2, 0, 4.1, (t) => { const n = Math.floor(t), c = [90, -90, 0, 180][n % 4], s = t - n; return [c, s > 0.3 && s < 0.42 ? 1 : 0, s > 0.34 && s < 0.39 ? 'glisse' : ''] }],
      // Son éclipse, gardée à fond, à l'arrêt puis en l'air.
      'eclipse': [2.1, 0.25, 2.05, (t) => [0, 0, t > 0.3 && t < 2 ? (t > 0.33 ? 'contre charge' : 'contre') : '']],
      // Relevés au point final du déplacement : R2 lâché en plein virage après un R1, et un demi-tour à R2 pendant que le saut se garde.
      'r1-vol-lache-virage': [2.3, 1.46, 1.72, (t) => [t > 0.62 ? 180 : 0, 1, t >= 0.5 && t < 0.55 ? 'propulsion' : t >= 0.62 && t < 1.52 ? 'charge' : '', 0.05], 60],
      'saut-garde-r2-demi-tour': [1.6, 1.08, 1.34, (t) => [t > 1.12 ? 180 : 0, 1, t >= 1 && t < 1.7 ? (t >= 1.12 ? 'saut charge' : 'saut') : '']],
      'eclipse-vol': [2.1, 0.25, 2.05, (t) => [0, 0, t > 0.3 && t < 2 ? (t > 0.33 ? 'contre charge' : 'contre') : '', 0], 40],
      // Face à quelqu'un, remis à deux mètres à chaque fois : gauche, droite, vers lui, sans rien pousser, en arrière, puis au dernier moment.
      'esquive-ennemi': [9.6, 0.2, 9.5, (t) => {
        const n = Math.floor(t / 1.6), s = t - n * 1.6, lui = J.adversaires.mannequins[57]
        if (n !== la.tour) {
          la.tour = n; P.reglages.adversaires.attaque = 0; P.reglages.adversaires.parade = 0
          for (const m of J.adversaires.mannequins) if (m !== lui && !m.absent) m.disparaitre()
          // Chez lui : plus loin, sa bande le rappelle.
          const { x, y = 0, z } = lui.depart; J.vie.revenir(); J.corps.placer(x, y, z - 2, 0); lui.arriver(x, y, z, Math.PI); P.camera.lacet = 0; P.camera.tangage = -0.1
        }
        // Seul, il s'enfuirait.
        if (lui.humeur === 'fuit') lui.prendre('traine')
        lui.allure = null; if (n < 5) Object.assign(lui, { x: lui.depart.x, z: lui.depart.z })
        if (n === 5 && s > 0.3 && !la.frappe) { la.frappe = true; const { menace } = J.adversaires; menace.reveiller(J); menace.attaquant = lui; lui.attaquer(0.25) }
        return [[90, -90, 0, 0, 180, 90][n] ?? 0, n !== 3 && s > 0.38 && s < 0.5 ? 1 : 0, s > 0.42 && s < 0.47 ? 'glisse' : '']
      }],
      // Le nouveau combo sur quelqu'un : de tout près, puis (`-suite`) de loin, puis un seul coup et la garde.
      ...Object.fromEntries(['combo-boxe', 'combo-boxe-suite'].map((n_) => [n_, [5.4, n_.endsWith('suite') ? 2.45 : 0.28, n_.endsWith('suite') ? 5.35 : 1.75, (t) => {
        const n = Math.floor(t / 2.2), s = t - n * 2.2, lui = J.adversaires.mannequins[57]
        if (n !== la.tour || t === 0) {
          la.tour = n; P.reglages.adversaires.attaque = 0; P.reglages.adversaires.parade = 0
          for (const m of J.adversaires.mannequins) if (m !== lui && !m.absent) m.disparaitre()
          const { x, y = 0, z } = lui.depart; J.vie.revenir(); J.corps.placer(x, y, z - [1.5, 6.5, 1.5][n], 0); lui.arriver(x, y, z, Math.PI); P.camera.lacet = 0.5; P.camera.tangage = -0.1
        }
        if (lui.humeur === 'fuit') lui.prendre('traine')
        lui.allure = null
        return [0, 0, s > 0.3 && (n < 2 ? s < 1.55 : s < 0.34) && Math.floor(t * 60) % 6 < 3 ? 'poings' : '']
      }]])),
      // Ses quatre combos, l'un après l'autre.
      'combos-boxe': [10.2, 0.28, 10.1, (t) => {
        const n = Math.min(3, Math.floor(t / 2.5)), s = t - n * 2.5, la0 = J.adversaires.mannequins[57].depart, lui = (la.eux ??= [J.adversaires.mannequins[57], ...J.adversaires.mannequins.filter((m, i) => i !== 57 && !m.absent)])[n]
        if (n !== la.tour || t === 0) {
          la.tour = n; P.reglages.adversaires.attaque = 0; P.reglages.adversaires.parade = 0
          for (const m of J.adversaires.mannequins) if (m !== lui && !m.absent) m.disparaitre()
          const { x, y = 0, z } = la0; J.vie.revenir(); J.corps.placer(x, y, z - 1.5, 0); lui.arriver(x, y, z, Math.PI); P.camera.lacet = 0.5; P.camera.tangage = -0.1
          J.pouvoirs.reglages.combat.lequel = n + 1
        }
        if (lui.humeur === 'fuit') lui.prendre('traine')
        lui.allure = null
        return [0, 0, s > 0.3 && s < 1.75 && Math.floor(t * 60) % 6 < 3 ? 'poings' : '']
      }],
      // Triangle après un, deux, puis trois coups. Pour le dernier, ils sont plusieurs autour d'elle.
      'triangles-boxe': [9.8, 0.28, 9.7, (t) => {
        const n = Math.min(3, Math.floor(t / 2.4)), s = t - n * 2.4, tous = (la.eux ??= [J.adversaires.mannequins[57], ...J.adversaires.mannequins.filter((m, i) => i !== 57 && !m.absent)]), la0 = tous[0].depart
        if (n !== la.tour || t === 0) {
          la.tour = n; la.fini = false; P.reglages.adversaires.attaque = 0; P.reglages.adversaires.parade = 0
          const eux = n < 3 ? [tous[n]] : [tous[3], tous[0], tous[1]], { x, y = 0, z } = la0
          for (const m of J.adversaires.mannequins) if (!eux.includes(m) && !m.absent) m.disparaitre()
          J.vie.revenir(); J.corps.placer(x, y, z - 1.5, 0); P.camera.lacet = 0.5; P.camera.tangage = -0.1
          eux.forEach((m, i) => m.arriver(x + [0, 1.5, -1.5, 0.9][i], y, z + [0, 0.2, 0.1, 1.5][i], Math.PI))
          J.pouvoirs.reglages.combat.lequel = [1, 2, 3, 4][n]; la.eux_ = eux
        }
        for (const m of la.eux_) { if (m.humeur === 'fuit') m.prendre('traine'); m.allure = null }
        const assez = J.pouvoirs.combat.rang >= [1, 2, 3, 3][n]
        if (s > 0.35 && J.pouvoirs.combat.frappe?.coup.nom.match(/talon qui|deux paumes|moulin/)) la.fini = true
        return [0, 0, s > 0.3 && !la.fini && Math.floor(t * 60) % 6 < 3 ? (assez ? 'pieds' : 'poings') : '']
      }],
      // Son salto arrière seul, puis avec R1 derrière : elle le rejoint là-haut, et Carré l'y travaille.
      'talon-r1': [5.8, 0.28, 5.7, (t) => {
        const n = t < 2 ? 0 : 1, s = t - n * 2, lui = J.adversaires.mannequins[57]
        if (n !== la.tour || t === 0) {
          la.tour = n; la.parti = null; P.reglages.adversaires.attaque = 0; P.reglages.adversaires.parade = 0
          const { x, y = 0, z } = lui.depart
          for (const m of J.adversaires.mannequins) if (m !== lui && !m.absent) m.disparaitre()
          J.vie.revenir(); J.corps.placer(x, y, z - 1.5, 0); P.camera.lacet = 0.5; P.camera.tangage = -0.1
          lui.arriver(x, y, z, Math.PI); J.pouvoirs.reglages.combat.lequel = 1
        }
        if (lui.humeur === 'fuit') lui.prendre('traine')
        lui.allure = null
        const { combat } = J.pouvoirs
        if (s > 0.35 && combat.frappe?.coup.nom.includes('talon qui')) la.parti ??= s
        if (la.parti === null) return [0, 0, s > 0.3 && Math.floor(t * 60) % 6 < 3 ? (combat.rang >= 1 ? 'pieds' : 'poings') : '']
        const depuis = s - la.parti
        if (!n) return [0, 0, '']
        return [0, 0, depuis > 0.42 && depuis < 0.48 ? 'propulsion' : depuis > 0.6 && Math.floor(t * 60) % 20 < 3 ? 'poings' : '']
      }],
      // Triangle : trois brefs, un gardé, puis un saut et deux brefs, puis un saut et un gardé.
      'tirs': [9.6, 0.28, 9.5, (t) => {
        const lui = J.adversaires.mannequins[57]
        if (t === 0 || (la.tour !== 1 && t > 4.6)) {
          la.tour = t === 0 ? 0 : 1; P.reglages.adversaires.attaque = 0; P.reglages.adversaires.parade = 0
          const { x, y = 0, z } = lui.depart
          for (const m of J.adversaires.mannequins) if (m !== lui && !m.absent) m.disparaitre()
          J.vie.revenir(); J.corps.placer(x, y, z - 6, 0); P.camera.lacet = 0.5; P.camera.tangage = 0
          lui.arriver(x, y, z, Math.PI); lui.vie = 11
        }
        if (lui.humeur === 'fuit') lui.prendre('traine')
        lui.allure = null
        const bref = [0.5, 0.85, 1.2, 5.25, 5.55].some((d) => t > d && t < d + 0.06), garde = (t > 2.2 && t < 3.3) || (t > 7.2 && t < 8.1)
        return [0, 0, bref || garde ? 'pieds' : (t > 4.9 && t < 5) || (t > 6.9 && t < 7) ? 'saut' : '']
      }],
      // Sur un groupe : deux brefs, un chargé qui en frôle un et en souffle quatre, puis un chargé au sol, sans personne.
      'tirs-groupe': [7.4, 0.28, 7.3, (t) => {
        const tous = J.adversaires.mannequins, lui = tous[57]
        if (t === 0) {
          P.reglages.adversaires.attaque = 0; P.reglages.adversaires.parade = 0
          const { x, y = 0, z } = lui.depart
          la.eux = [lui, ...tous.filter((m) => m !== lui && m.humain && !m.absent)].slice(0, 5)
          for (const m of tous) if (!la.eux.includes(m) && !m.absent) m.disparaitre()
          J.vie.revenir(); J.corps.placer(x, y, z - 8, 0); P.camera.lacet = 0; P.camera.tangage = -0.05
          la.ou = [[2.2, 0], [3.4, 0.7], [2.6, 2.6], [4.6, -1], [2.6, -3.7]].map(([dx, dz]) => [x + dx, y, z + dz])
          // Chez eux ici : ailleurs, leur bande les rappelle.
          la.eux.forEach((m, i) => { m.demenager(...la.ou[i], Math.PI); m.depart = { ...m.depart, groupe: lui.depart.groupe }; m.vie = 11 })
        }
        // Les deux brefs l'ont fait reculer : tout le monde reprend sa place.
        if (Math.round(t * 60) === 96) la.eux.forEach((m, i) => m.arriver(...la.ou[i], Math.PI))
        if (t < 2.6) for (const m of la.eux) { if (m.humeur === 'fuit') m.prendre('traine'); m.allure = null }
        const bref = [0.5, 0.95].some((d) => t > d && t < d + 0.06), garde = (t > 1.6 && t < 2.6) || (t > 5 && t < 6)
        return [0, 0, bref || garde ? 'pieds' : '']
      }],
      // En courant, puis en sautant : un tir sur l'autre, d'une main puis de l'autre.
      'tirs-course': [2.6, 0.5, 2.4, (t) => [0, 1, [0.7, 1, 1.3, 1.75, 2.05].some((d) => t > d && t < d + 0.06) ? 'pieds' : t > 1.5 && t < 1.55 ? 'saut' : '']],
      // Là-haut : cinq combos de quatre Carré, comme son arbre les choisit. Puis un seul, et Carré gardé, qui l'envoie tout de suite au sol.
      'air-carre': [17.4, 0.28, 17.3, (t) => {
        const n = Math.min(5, Math.floor(t / 2.9)), s = t - n * 2.9, lui = J.adversaires.mannequins[57]
        if (n !== la.tour || t === 0) {
          la.tour = n; la.parti = null; P.reglages.adversaires.attaque = 0; P.reglages.adversaires.parade = 0
          const { x, y = 0, z } = lui.depart
          for (const m of J.adversaires.mannequins) if (m !== lui && !m.absent) m.disparaitre()
          J.vie.revenir(); J.corps.placer(x, y, z - 1.5, 0); P.camera.lacet = 0.5; P.camera.tangage = -0.1
          lui.arriver(x, y, z, Math.PI); lui.vie = 11; J.pouvoirs.reglages.combat.lequel = 1
        }
        if (lui.humeur === 'fuit') lui.prendre('traine')
        lui.allure = null
        const { combat } = J.pouvoirs
        if (s > 0.35 && combat.frappe?.coup.nom.includes('talon qui')) la.parti ??= s
        if (la.parti === null) return [0, 0, s > 0.3 && Math.floor(t * 60) % 6 < 3 ? (combat.rang >= 1 ? 'pieds' : 'poings') : '']
        const depuis = s - la.parti
        if (depuis < 0.48) return [0, 0, depuis > 0.42 ? 'propulsion' : '']
        if (n < 5) return [0, 0, depuis > 0.5 && depuis < 1.9 && Math.floor(t * 60) % 6 < 3 ? 'poings' : '']
        return [0, 0, (depuis > 0.55 && depuis < 0.62) || (depuis > 0.9 && depuis < 1.5) ? 'poings' : '']
      }],
      // Il se relève après le gros poing, puis elle revient sur lui.
      'combo-releve': [9, 0.28, 8.9, (t) => {
        const lui = J.adversaires.mannequins[57]
        if (t === 0) {
          P.reglages.adversaires.attaque = 0; P.reglages.adversaires.parade = 0
          for (const m of J.adversaires.mannequins) if (m !== lui && !m.absent) m.disparaitre()
          const { x, y = 0, z } = lui.depart; J.vie.revenir(); J.corps.placer(x, y, z - 1.5, 0); lui.arriver(x, y, z, Math.PI); P.camera.lacet = 0.5; P.camera.tangage = -0.1
          J.pouvoirs.reglages.combat.lequel = 1
        }
        if (lui.humeur === 'fuit') lui.prendre('traine')
        lui.allure = null
        return [0, t > 2 && Math.hypot(lui.x - J.corps.x, lui.z - J.corps.z) > 2.5 ? 1 : 0, ((t > 0.3 && t < 1.55) || t > 7) && Math.floor(t * 60) % 6 < 3 ? 'poings' : '']
      }],
      'esquive-course': [6.2, 0.9, 6.1, (t) => { const n = Math.floor(t / 1.2), s = t % 1.2; return [s > 0.96 && s < 1.15 && n ? [90, -90, 0, 180][(n - 1) % 4] : 0, 1, n && s > 1 && s < 1.05 ? 'glisse' : ''] }],
      'esquive-vol': [5.6, 0.9, 5.5, (t) => { const n = Math.floor(t / 1.1), s = t % 1.1; return [s > 0.96 && n ? [90, -90, 0, 180][(n - 1) % 4] : 0, 1, n && s > 1 && s < 1.05 ? 'charge glisse' : 'charge', 0.1] }, 70],
      'esquive-chute': [1.6, 0.2, 1.5, (t) => [90, t > 0.3 && t < 0.5 ? 1 : 0, t > 0.34 && t < 0.39 ? 'glisse' : ''], 14],
      // R2, R1, puis R2 : son élan ne casse jamais.
      'chaine-air': [3, 0.9, 2.6, (t) => [0, 1, (t > 0.2 && t < 1.2) || t > 1.7 ? 'charge' : t >= 1.25 && t < 1.3 ? 'propulsion' : '', 0.1], 60],
      'depart-air': [1.6, 0.2, 1.2, (t) => [0, 1, t >= 0.3 && t < 0.35 ? 'propulsion' : '', 0.1], 8],
      'depart-haut': [1.6, 0, 1, (t) => [0, 0, R1(t), 1]],
      'depart-bas': [1.6, 0, 1, (t) => [0, 1, R1(t), -0.8], 22],
      'depart-bas-bord': [1.4, 0, 1.2, (t) => [0, 1, R1(t), la.hausse], 0, false, true, 9, 7],
      'depart-derriere': [2, 0.9, 1.7, (t) => [0, 1, t >= 1 && t < 1.05 ? 'propulsion' : '', 0.1, t >= 0.98 ? 180 : 0]],
      'charge': [3, 0.95, 2.3, (t) => [0, 1, t >= 1 && t < 2 ? 'charge' : '']],
    }
    const bilan = {}, la = { hausse: 0 }, R1 = (t) => (t >= 0.1 && t < 0.15 ? 'propulsion' : '') + (pret() ? ' saut' : ''), pret = () => { const e = J.pouvoirs.elan; return e && e.reste < 0.25 && e.reste > 0.13 }, garde = () => { const e = J.pouvoirs.elan; return (e && e.reste < 0.28) || J.mouvement === 'rebond' }
    if (HEURE) P.reglages.ambiance.heure = HEURE
    if (DEBOUT) P.reglages.perso.debout = DEBOUT
    for (const nom of noms.length ? noms : Object.keys(SC)) {
      const [duree, de, a, ordres, haut = 0, mur = false, rebord = false, loin = 0, auDessus = 0] = SC[nom]
      if (J.pouvoirs.reglages.elan) J.pouvoirs.reglages.elan.pose = POSE
      J.vie.revenir(); J.corps.placer(-240, 0, nom.startsWith('demi') ? -60 : -135, 0)
      // Le long d'un mur : on le cherche de chaque côté de la rue, et on se met à un demi-mètre.
      const vide = () => ({ gardees: new Set(), actions: [], enMain: 'clavier', x: 0, y: 0, lacet: 0, tangage: 0 })
      // Le long d'un mur : on le cherche dans la rue, à un demi-mètre, là où rien ne l'arrête.
      if (mur) {
        const dir = () => { const d = vide(), l = P.camera.lacet; d.y = Math.cos(l) * 0.5; d.x = Math.sin(l) * 0.5; return d }
        const essais = []
        for (let z = -200; z < 200; z += 4) for (let x = -300; x < -150; x += 0.15) { const sol = J.terrain.sol(x, z, 0.3, 1); if (sol && [0, 3, 6, 9].every((d) => { const m = J.terrain.mur(x, z + d, 0.55, 1.3, 0.9); return m && !m.coin && Math.abs(m.x) > 0.95 && m.profondeur < 0.12 })) { essais.push([x, sol.hauteur, z, Math.sign(J.terrain.mur(x, z, 0.55, 1.3, 0.9).x)]); break } }
        let la = null
        for (const e of essais.slice(0, 40)) { J.vie.revenir(); J.corps.placer(e[0], e[1], e[2], 0); for (let i = 0; i < 150; i++) P.avancer(1 / 60, dir()); if (J.corps.z - e[2] > 5 && P.vue.murProche) { la = e; break } }
        if (!la) throw new Error('pas de mur sur ' + essais.length)
        bilan.cote = la[3]
        J.vie.revenir(); J.corps.placer(la[0], la[1], la[2], 0)
      }
      if (rebord) {
        let vu = null
        cherche: for (let x = -300; x < 100; x += 5) for (let z = -250; z < 200; z += 8) {
          const sol = J.terrain.sol(x, z, 0.3, 30); if (!sol) continue
          J.vie.revenir(); J.corps.placer(x, sol.hauteur, z, 0)
          for (const h of [0.25, 0.4]) { P.camera.lacet = 0; P.camera.tangage = -h; for (let i = 0; i < 4; i++) P.avancer(1 / 60, vide()); const b = P.vue.vise
            if (b && b.genre === 'bord' && b.nz < -0.9 && b.z - z > 11 && b.z - z < 20 && Math.abs(b.x - x) < 1.5 && b.y - sol.hauteur > 3 && b.y - sol.hauteur < 12) { vu = [x, sol.hauteur, z, b]; la.hausse = h; break cherche } }
        }
        if (!vu) throw new Error('pas de rebord')
        J.vie.revenir(); J.corps.placer(vu[0], vu[1], vu[2], 0)
        la.place = loin ? [vu[3].x, vu[3].y + auDessus, vu[3].z - loin] : null
      } else la.place = null
      for (let i = 0; i < 60; i++) P.avancer(1 / 60, vide())
      if (haut) { J.corps.y += haut; J.corps.auSol = false }
      if (la.place) { const [x, y, z] = la.place; J.corps.placer(x, y, z, 0); J.corps.auSol = false; P.camera.lacet = 0; la.hausse = null; for (let h = -0.9; h < 0.5 && la.hausse === null; h += 0.05) { P.camera.tangage = -h; J.corps.placer(x, y, z, 0); J.corps.auSol = false; P.avancer(1 / 60, vide()); P.avancer(1 / 60, vide()); const b = P.vue.vise; if (b && b.genre === 'bord' && Math.abs(b.z - (z + loin)) < 0.6) la.hausse = h } bilan.vise = la.hausse; J.corps.placer(x, y, z, 0); J.corps.auSol = false }
      const film = Object.assign(document.createElement('canvas'), { width: 960, height: 720 }), c = film.getContext('2d', { alpha: false })
      const out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new MB.BufferTarget() })
      const video = new MB.CanvasSource(film, { codec: 'avc', bitrate: 5e6, keyFrameInterval: 2 }); out.addVideoTrack(video, { frameRate: 60 }); await out.start()
      const vig = []; let gardee = ''
      for (let i = 0; i < duree * 60; i++) {
        const t = i / 60, [regard, f, touche = '', hausse, cote = 0] = ordres(t); let cap = regard; if (hausse !== undefined) { P.camera.lacet = cap * Math.PI / 180; P.camera.tangage = -hausse } cap += cote
        const d = vide(), l = P.camera.lacet, [ux, uz] = [Math.sin(cap * Math.PI / 180), Math.cos(cap * Math.PI / 180)]
        d.y = (ux * Math.sin(l) + uz * Math.cos(l)) * f; d.x = (uz * Math.sin(l) - ux * Math.cos(l)) * f
        for (const une of touche.split(' ').filter(Boolean)) { if (!gardee.split(' ').includes(une)) J.presser(une); d.gardees.add(une) } gardee = touche
        P.avancer(1 / 60, d)
        const v = P.vue, o = P.camera.oeil
        if (!JEU) { o.fov = /^(rebord|renvoi|depart)/.test(nom) ? 34 : /^(vol-petits|piquer)/.test(nom) ? 25 : /^combo/.test(nom) ? 17 : 20; if (nom.endsWith('-face')) o.position.set(v.x + 1.5, v.y + 1, v.z + 6); else if (nom.endsWith('-dos')) o.position.set(v.x - 1.5, v.y + 1, v.z - 6); else o.position.set(v.x + (mur ? 6 * bilan.cote : 6), v.y + 1, v.z + (mur ? 2.5 : 0.4)); o.lookAt(v.x, v.y + 0.78 - BAS, v.z); o.updateProjectionMatrix(); o.updateMatrixWorld(true) }
        if (JEU) { const e = o.matrixWorld.elements, c_ = Math.atan2(e[8], e[10]) * 180 / Math.PI, de_ = la.vers === undefined ? 0 : ((c_ - la.vers + 540) % 360) - 180; la.vers = c_; if (t % 2.2 > 0.1) { (la.tours ??= []).push(de_) } }
        P.dessiner()
        c.drawImage(toile, 0, 0, 960, 720); c.fillStyle = '#fff'; c.font = '20px sans-serif'
        c.fillText(`${nom} ${t.toFixed(2)} s  ${v.mouvement}  ` + [...G.animations.pistes].filter(([, q]) => q.part.valeur > 0.1).map(([n, q]) => `${n} ${q.part.valeur.toFixed(1)}`).join(' | '), 12, 25)
        await video.add(t, 1 / 60)
        if (t >= de && t <= a && i % (nom === 'repos' || nom === 'attente-face' ? 24 : mur || haut > 20 ? 4 : UNE_SUR) === 0) { const m = Object.assign(document.createElement('canvas'), { width: 320, height: 300 }); m.getContext('2d').drawImage(film, 160, 30, 640, 600, 0, 0, 320, 300); const g = m.getContext('2d'); g.fillStyle = '#fff'; g.font = '14px sans-serif'; g.fillText(t.toFixed(2), 6, 16); vig.push(m) }
      }
      await out.finalize()
      const pl = Object.assign(document.createElement('canvas'), { width: 320 * 7, height: 300 * Math.ceil(vig.length / 7) }), g = pl.getContext('2d'); vig.forEach((m, k) => g.drawImage(m, (k % 7) * 320, Math.floor(k / 7) * 300))
      const u8 = new Uint8Array(out.target.buffer); let bin = ''; for (let k = 0; k < u8.length; k += 32768) bin += String.fromCharCode(...u8.subarray(k, k + 32768))
      const dit = la.tours ? `${nom} : caméra, au plus ${Math.max(...la.tours.map(Math.abs)).toFixed(2)}° par image, ${la.tours.reduce((a, b) => a + Math.abs(b), 0).toFixed(0)}° en tout, le pire aux images ${la.tours.map((v, i) => [Math.abs(v), i]).sort((a, b) => b[0] - a[0]).slice(0, 6).map(([v, i]) => `${i} (${v.toFixed(1)})`).join(', ')}` : ""; la.tours = undefined
      bilan[nom] = { dit, mp4: btoa(bin), planche: pl.toDataURL('image/jpeg', 0.85).split(',')[1] }
    }
    delete bilan.cote; delete bilan.vise
    return bilan
  }, { noms: process.argv.slice(2), UNE_SUR: Number(process.env.UNE_SUR ?? 2), POSE: Number(process.env.POSE ?? 0), DEBOUT: Number(process.env.DEBOUT ?? 0), BAS: Number(process.env.BAS ?? 0), HEURE: Number(process.env.HEURE ?? 0), JEU: process.env.VRAIE === '1' })
  fs.mkdirSync(SORTIE, { recursive: true })
  for (const [n, { mp4, planche, dit }] of Object.entries(r)) { if (dit) console.log(dit); fs.writeFileSync(`${SORTIE}/${n}.mp4`, Buffer.from(mp4, 'base64')); fs.writeFileSync(`${SORTIE}/${n}.jpg`, Buffer.from(planche, 'base64')) }
  console.log(Object.keys(r).join(' '), 'erreurs', erreurs.slice(0, 5))
} finally { await b.close(); await s.fermer() }
