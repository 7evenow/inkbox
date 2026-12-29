/** La page : choisir une animation, la regarder, la corriger, l'envoyer. */
import './animations.css'
import { type Correction, osTouches, type PointCorrige } from '../../src/affichage/corrections'
import { creer } from '../../src/interface/elements'
import { PROPRIETAIRES, rangDe } from '../catalogue/classement'
import { brancherLaBarre, DANS_LE_HUB, depot, relireLEssai } from '../depot/barre'
import { commun } from '../catalogue/partage'
import { ouvrirSelecteur } from '../catalogue/selecteur'
import { Carnet } from './carnet'
import { type Animation, CORPS, FICHIERS, type Modele, modele, type QuiJoue, scenesQuiLaJouent } from './catalogue'
import { corrigerOs, deplacerBassin, nouveauPoint, pointIci, portee, poserCorrection, vide } from './modele'
import { ANGLES, corpsDApercu, type Forme, type Instant, NOMS_DES_OS, Vue } from './vue'

const el = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T
const bouton = (id: string) => el<HTMLButtonElement>(id)
const presser = (b: Element, oui: boolean) => b.setAttribute('aria-pressed', String(oui))
/** Un pas d'image, en secondes. */
const PAS = 1 / 30

const carnet = new Carnet()
let ouvert: Modele | null = null
let animation: Animation | null = null
let [t, duree, boucle, joue, vitesse] = [0, 1, false, true, 1]
let [forme, original, fantome, reperes] = ['auto' as Forme, false, true, true]
/** Demandes d'ouverture : seule la dernière compte, le premier chargement d'un perso prend un moment. */
let demande = 0

const correction = (): Correction => carnet.correction(animation!.groupe, animation!.nom)
const partout = () => el<HTMLInputElement>('partout').checked
const retenir = () => carnet.retenir(animation!.groupe, animation!.nom)

/** Avant d'écrire : la lecture s'arrête, et l'instant se cale sur le point qui est tout près. */
function figer(): void {
  ;[joue, original, t] = [false, false, Math.min(t, duree)]
  const point = !partout() && pointIci(correction(), t)
  if (point) t = point.t
  retenir()
}

const vue = new Vue(el<HTMLCanvasElement>('rendu'), el<HTMLCanvasElement>('calque'), {
  prendre: figer,
  os: (nom, origine, vu) => corrigerOs(correction(), t, duree, boucle, partout(), nom, origine, vu),
  bassin: (ecart) => deplacerBassin(correction(), t, duree, boucle, partout(), ecart),
  lacher: () => {
    carnet.finir()
    rafraichir()
  },
  choisir: (os) => {
    vue.choisi = os
    rafraichir()
  },
})

const instant: Instant = {
  get anim() {
    return animation!.nom
  },
  get t() {
    return Math.min(t, duree)
  },
  get boucle() {
    return boucle
  },
  get forme() {
    return forme
  },
  get original() {
    return original
  },
  get fantome() {
    return fantome && !vide(correction())
  },
  get reperes() {
    return reperes
  },
  corriger: (os) => poserCorrection(correction(), t, duree, boucle, os),
}

async function choisirPerso(qui: QuiJoue, anim?: string): Promise<void> {
  const tour = ++demande
  for (const b of el('corps').children) presser(b, (b as HTMLElement).dataset.qui === qui)
  el('attente').hidden = false
  el('attente').textContent = `Ouverture : ${CORPS[qui]}…`
  try {
    const neuf = await modele(qui)
    if (tour !== demande) return
    ouvert = neuf
    el('attente').hidden = true
    lister()
    const premiere = el('liste').querySelector('button')?.dataset.nom
    choisir(neuf.animations.find((a) => a.nom === (anim ?? animation?.nom)) ?? neuf.animations.find((a) => a.nom === premiere) ?? neuf.animations[0]!)
  } catch (erreur) {
    console.error(erreur)
    if (tour === demande) el('attente').textContent = `Impossible d'ouvrir ${CORPS[qui]}.`
  }
}

function choisir(neuve: Animation): void {
  carnet.finir()
  animation = neuve
  const infos = ouvert!.moule.infos[neuve.nom]
  const clip = ouvert!.moule.animations.get(neuve.nom)!
  ;[duree, boucle, t, joue] = [clip.duration || 1, infos?.boucle ?? false, 0, true]
  vue.choisi = null
  vue.montrer(ouvert!, neuve.nom)
  el('bras').hidden = ouvert!.qui !== 'premier'
  for (const b of el('liste').querySelectorAll('button')) {
    presser(b, b.dataset.nom === neuve.nom)
    if (b.dataset.nom === neuve.nom) b.scrollIntoView({ block: 'nearest' })
  }
  const curseur = el<HTMLInputElement>('curseur')
  curseur.max = String(duree)
  for (const id of ['avant', 'apres']) el<HTMLInputElement>(id).max = String(Math.max(0.2, Math.round(duree * 100) / 100))
  el<HTMLInputElement>('partout').checked = !!correction().toute && !correction().points?.length
  rafraichir()
}

function lister(): void {
  const cherche = el<HTMLInputElement>('chercher').value.trim().toLowerCase()
  const seulement = bouton('communs').getAttribute('aria-pressed') === 'true'
  const trouvees = ouvert!.animations.filter((a) => a.nom.toLowerCase().includes(cherche) && (!seulement || commun(a.usagers)))
  const boutonDe = (a: Animation) => {
    const b = creer('button', { type: 'button', 'data-nom': a.nom }, a.nom)
    presser(b, a.nom === animation?.nom)
    const qui = commun(a.usagers)
    if (qui) {
      b.title = `Commun : ${qui}`
      b.append(creer('span', { class: 'commun' }, 'commun'))
    }
    if (carnet.modifiee(a.groupe, a.nom)) b.dataset.modifiee = ''
    b.addEventListener('click', () => choisir(a))
    return b
  }
  // Le perso ouvert d'abord, puis ce qui n'est à personne ; dans chacun, les catégories dans l'ordre commun.
  el('liste').replaceChildren(
    ...(['elle', 'lui', 'commun'] as const).flatMap((perso) => {
      const siennes = trouvees.filter((a) => a.perso === perso)
      if (!siennes.length) return []
      const categories = [...new Set(siennes.map((a) => a.categorie))].sort((a, b) => rangDe(a) - rangDe(b))
      return [
        creer('h3', {}, PROPRIETAIRES[perso]),
        ...categories.flatMap((categorie) => [
          creer('h4', {}, categorie),
          ...siennes.filter((a) => a.categorie === categorie).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map(boutonDe),
        ]),
      ]
    }),
  )
}

/** Le même choix en images que dans l'éditeur de cinématiques : on la voit jouer avant de la prendre. */
function voirEnImages(): void {
  if (!ouvert || !animation) return
  const { animations, qui } = ouvert
  ouvrirSelecteur({
    titre: 'Choisir une animation',
    qui: qui === 'premier' ? 'lui' : 'elle',
    corps: corpsDApercu(ouvert, animation.nom),
    entrees: animations.map(({ nom, perso, categorie, usagers }) => ({ valeur: nom, nom, anim: nom, perso, categorie, commun: commun(usagers) })),
    valeur: animation.nom,
    choisir: (nom) => choisir(animations.find((a) => a.nom === nom)!),
  })
}

/** Le point que montrent les réglages : celui qui est à l'instant montré. */
const pointChoisi = (): PointCorrige | null => (animation && !partout() ? pointIci(correction(), t) : null)

function rafraichir(): void {
  if (!animation) return
  const c = correction()
  el('titre').textContent = `${CORPS[ouvert!.qui]} · ${animation.nom}`
  el('garde').textContent = { 'du jeu': '', 'dans ce navigateur': 'Gardé dans ce navigateur', 'en cours': 'Envoi…', gardé: 'Gardé' }[carnet.garde]
  bouton('annuler').disabled = !carnet.peutAnnuler
  bouton('refaire').disabled = !carnet.peutRefaire
  bouton('envoyer').disabled = carnet.modifiees.length === 0 && !el<HTMLTextAreaElement>('mot').value.trim()
  for (const b of el('liste').querySelectorAll('button')) {
    const a = ouvert!.animations.find((x) => x.nom === b.dataset.nom)!
    if (carnet.modifiee(a.groupe, a.nom)) b.dataset.modifiee = ''
    else delete b.dataset.modifiee
  }
  el('a-qui').textContent = `${FICHIERS[animation.groupe].pour} ${boucle ? 'Elle tourne en boucle.' : ''} Durée : ${duree.toFixed(2)} s.`
  const qui = commun(animation.usagers)
  el('commun').hidden = !qui
  el('commun').textContent = `Geste commun : ${qui}. Ta correction les change tous.`
  const scenes = scenesQuiLaJouent(animation.nom)
  el('scenes').hidden = scenes.length === 0
  el('scenes').textContent = `Aussi jouée dans : ${scenes.join(', ')}. Les poses retouchées par-dessus, dans ces scènes, peuvent se décaler.`

  const os = vue.choisi
  el('nom-os').textContent = os ? NOMS_DES_OS[os]! : 'Aucun point choisi'
  el('aide-os').hidden = !!os
  el('choix-os').hidden = !os
  // Une main ou un pied a ses flèches et ses anneaux ensemble : rien à choisir.
  for (const b of el('choix-os').querySelectorAll<HTMLButtonElement>('[data-mode]')) b.hidden = !!os && /^(main|pied)/.test(os)
  for (const b of el('choix-os').querySelectorAll<HTMLButtonElement>('[data-mode]')) presser(b, b.dataset.mode === vue.mode)
  bouton('rendre-os').disabled = !os || !(osTouches(c).has(os) || (os === 'bassin' && [c.toute, ...(c.points ?? [])].some((p) => p?.place)))
  el('du-point').hidden = partout()
  marquer()
}

/** Les points sur la réglette, et les réglages de celui qui est là. */
let dessine = ''
function marquer(): void {
  if (!animation) return
  const points = correction().points ?? []
  const ici = pointChoisi()
  const cle = JSON.stringify([points.map((p) => [p.t, p.avant, p.apres]), ici?.t, duree])
  if (cle !== dessine) {
    dessine = cle
    const pc = (v: number) => `${(Math.min(1, Math.max(0, v / duree)) * 100).toFixed(2)}%`
    el('portees').replaceChildren(
      ...points.map((p) => {
        const zone = creer('div', {})
        zone.style.left = pc(p.t - p.avant)
        zone.style.width = pc(Math.min(duree, p.t + p.apres) - Math.max(0, p.t - p.avant))
        return zone
      }),
    )
    el('points').replaceChildren(
      ...points.map((p) => {
        const marque = creer('button', { type: 'button', 'aria-label': `Point à ${p.t.toFixed(2)} s` })
        marque.style.left = pc(p.t)
        presser(marque, p === ici)
        marque.addEventListener('click', () => {
          ;[t, joue] = [p.t, false]
          rafraichir()
        })
        return marque
      }),
    )
  }
  el('quel-point').textContent = ici ? `Point à ${ici.t.toFixed(2)} s.` : 'Pas de point ici : tire le perso pour en poser un.'
  for (const [id, valeur] of [['avant', ici?.avant], ['apres', ici?.apres]] as const) {
    const reglette = el<HTMLInputElement>(id)
    reglette.disabled = !ici
    if (document.activeElement !== reglette) reglette.value = String(valeur ?? portee(duree))
    el(`v-${id}`).textContent = ici ? `${valeur!.toFixed(2)} s` : ''
  }
  bouton('supprimer').disabled = !ici
  bouton('ajouter').disabled = !!ici
  bouton('tout-enlever').disabled = vide(correction())
}

function modifier(faire: (c: Correction) => void): void {
  carnet.modifier(animation!.groupe, animation!.nom, faire)
  rafraichir()
}

function aller(a: number): void {
  joue = false
  t = boucle ? ((a % duree) + duree) % duree : Math.min(duree, Math.max(0, a))
  rafraichir()
}

function annuler(refaire: boolean): void {
  const quoi = refaire ? carnet.refaire() : carnet.annuler()
  if (!quoi) return
  // Le changement était ailleurs : on y retourne, pour le voir.
  const ailleurs = quoi.anim !== animation?.nom && ouvert?.animations.find((a) => a.nom === quoi.anim && a.groupe === quoi.groupe)
  if (ailleurs) choisir(ailleurs)
  joue = false
  rafraichir()
}

function supprimerPoint(): void {
  const point = pointChoisi()
  if (!point) return
  modifier((c) => c.points!.splice(c.points!.indexOf(point), 1))
}

// --- Les boutons ---

el('corps').append(...(Object.entries(CORPS) as [QuiJoue, string][]).map(([qui, nom]) => {
  const b = creer('button', { type: 'button', 'data-qui': qui }, nom)
  b.addEventListener('click', () => void choisirPerso(qui))
  return b
}))
el('angles').append(...Object.keys(ANGLES).map((angle) => {
  const b = creer('button', { type: 'button' }, angle)
  b.addEventListener('click', () => vue.regarder(angle))
  return b
}))
el('chercher').addEventListener('input', () => ouvert && lister())
bouton('images').addEventListener('click', voirEnImages)
bouton('communs').addEventListener('click', () => {
  presser(bouton('communs'), bouton('communs').getAttribute('aria-pressed') !== 'true')
  if (ouvert) lister()
})
for (const [id, lire, ecrire] of [
  ['fantome', () => fantome, (v: boolean) => (fantome = v)],
  ['original', () => original, (v: boolean) => (original = v)],
  ['reperes', () => reperes, (v: boolean) => (reperes = v)],
] as const)
  bouton(id).addEventListener('click', () => {
    ecrire(!lire())
    presser(bouton(id), lire())
  })
el<HTMLSelectElement>('forme').addEventListener('change', (e) => (forme = (e.target as HTMLSelectElement).value as Forme))
bouton('jouer').addEventListener('click', () => {
  joue = !joue
  if (joue && !boucle && t >= duree - 1e-3) t = 0
  rafraichir()
})
bouton('recule').addEventListener('click', () => aller(t - PAS))
bouton('avance').addEventListener('click', () => aller(t + PAS))
for (const b of el('vitesses').querySelectorAll<HTMLButtonElement>('button')) {
  presser(b, b.dataset.vitesse === '1')
  b.addEventListener('click', () => {
    vitesse = Number(b.dataset.vitesse)
    for (const autre of el('vitesses').children) presser(autre, autre === b)
  })
}
el<HTMLInputElement>('curseur').addEventListener('input', (e) => {
  // Près d'un point, on s'y arrête : c'est lui qu'on veut revoir.
  const vise = Number((e.target as HTMLInputElement).value)
  aller(pointIci(correction(), vise)?.t ?? vise)
})
for (const b of el('choix-os').querySelectorAll<HTMLButtonElement>('[data-mode]'))
  b.addEventListener('click', () => {
    vue.mode = b.dataset.mode as Vue['mode']
    rafraichir()
  })
bouton('rendre-os').addEventListener('click', () => {
  const os = vue.choisi!
  // Au point montré s'il y en a un, sinon partout où il a été touché.
  const point = pointChoisi()
  modifier((c) => {
    if (point) delete point.os[os]
    else for (const p of [c.toute, ...(c.points ?? [])]) if (p) delete p.os[os]
    if (os === 'bassin') for (const p of point ? [point] : [c.toute, ...(c.points ?? [])]) if (p) delete p.place
  })
})
el('partout').addEventListener('change', rafraichir)
bouton('ajouter').addEventListener('click', () => {
  joue = false
  modifier((c) => nouveauPoint(c, t, duree, boucle))
})
bouton('supprimer').addEventListener('click', supprimerPoint)
for (const id of ['avant', 'apres'] as const) {
  const reglette = el<HTMLInputElement>(id)
  reglette.addEventListener('input', () => {
    const point = pointChoisi()
    if (!point) return
    retenir()
    point[id] = Number(reglette.value)
    marquer()
  })
  reglette.addEventListener('change', () => {
    carnet.finir()
    reglette.blur()
    rafraichir()
  })
}
bouton('tout-enlever').addEventListener('click', () =>
  modifier((c) => {
    delete c.points
    delete c.toute
  }),
)
bouton('annuler').addEventListener('click', () => annuler(false))
bouton('refaire').addEventListener('click', () => annuler(true))
el('mot').addEventListener('input', rafraichir)
bouton('envoyer').addEventListener('click', async () => {
  const b = bouton('envoyer')
  const mot = el<HTMLTextAreaElement>('mot')
  const dit = mot.value.trim()
  const ici = dit && animation ? `${dit}\n(sur « ${animation.nom} », à ${t.toFixed(2)} s)` : dit
  b.disabled = true
  if (DANS_LE_HUB) {
    const repondre = (dit: string) => (el('reponse').textContent = dit)
    if (!depot.connecte) repondre('Pour enregistrer, connecte-toi d’abord depuis l’accueil (← Éditeurs).')
    else if (!carnet.modifiees.length) repondre('Rien à enregistrer : le mot part avec ta prochaine correction.')
    else {
      repondre('Enregistrement…')
      try {
        repondre((await carnet.enregistrer(depot, ici)) ? 'Enregistré sur la branche d’essai.' : 'C’était déjà enregistré.')
        mot.value = ''
        await relireLEssai()
      } catch (erreur) {
        repondre(erreur instanceof Error ? erreur.message : 'Pas enregistré.')
      }
    }
    rafraichir()
    return
  }
  const parti = await carnet.envoyer(ici, b).catch(() => false)
  el('reponse').textContent = parti ? 'Envoyé. Claude les met dans le jeu et te répond dans la discussion.' : 'Pas envoyé d’ici : dis simplement à Claude que tes corrections sont prêtes.'
  if (parti) mot.value = ''
  rafraichir()
})

addEventListener('keydown', (e) => {
  const cible = e.target as HTMLElement
  if (cible.tagName === 'TEXTAREA' || (cible as HTMLInputElement).type === 'search' || !animation) return
  const touche = e.key.toLowerCase()
  if ((e.ctrlKey || e.metaKey) && (touche === 'z' || touche === 'y')) annuler(touche === 'y' || e.shiftKey)
  else if (e.ctrlKey || e.metaKey) return
  else if (touche === ' ') bouton('jouer').click()
  else if (touche === 'arrowleft') aller(t - PAS)
  else if (touche === 'arrowright') aller(t + PAS)
  else if (touche === 'o') {
    original = true
    presser(bouton('original'), true)
  } else if (touche === 'r' && vue.choisi && !/^(main|pied)/.test(vue.choisi)) {
    vue.mode = vue.mode === 'deplacer' ? 'tourner' : 'deplacer'
    rafraichir()
  } else if (touche === 'p') bouton('ajouter').click()
  else if (touche === 'delete') supprimerPoint()
  else if (touche === 'escape') {
    vue.choisi = null
    rafraichir()
  } else return
  e.preventDefault()
})
addEventListener('keyup', (e) => {
  if (e.key.toLowerCase() !== 'o') return
  original = false
  presser(bouton('original'), false)
})

carnet.change = () => rafraichir()
new ResizeObserver(() => vue.redimensionner(el('toiles').clientWidth, el('toiles').clientHeight)).observe(el('toiles'))

let [avant, etatDuBouton] = [performance.now(), '']
function image(maintenant: number): void {
  const dt = Math.min(0.05, (maintenant - avant) / 1000)
  avant = maintenant
  if (animation) {
    if (joue) {
      t += dt * vitesse
      // Une animation qui ne boucle pas reste un instant sur sa fin, puis reprend.
      if (boucle) t %= duree
      else if (t > duree + 0.5) t = 0
    }
    vue.dessiner(instant, dt)
    el<HTMLInputElement>('curseur').value = String(Math.min(t, duree))
    el('temps').textContent = `${Math.min(t, duree).toFixed(2)} / ${duree.toFixed(2)} s`
    const libelle = joue ? 'Pause' : 'Lecture'
    if (libelle !== etatDuBouton) bouton('jouer').textContent = etatDuBouton = libelle
    marquer()
  }
  requestAnimationFrame(image)
}
requestAnimationFrame(image)

// Dans le hub, le mot n'est envoyé à personne : il reste avec l'enregistrement.
if (DANS_LE_HUB) el('mot').previousElementSibling!.textContent = 'Une note avec l’enregistrement'
// Dans le hub, les corrections enregistrées doivent être là avant le premier modèle.
void brancherLaBarre(bouton('envoyer')).then(() => {
  carnet.ouvrir()
  void choisirPerso('deuxieme')
})
