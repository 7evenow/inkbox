import './visionneuse.css'
import * as THREE from 'three'
import { Moule, mouvementsDeBase } from '../../src/affichage/moule'
import { CorpsCommun } from '../../src/affichage/corps-commun'
import type { Perso } from '../../src/affichage/perso'
import { Rendu, sansEclair } from '../../src/affichage/rendu'
import { borner } from '../../src/commun/maths'
import { creer } from '../../src/interface/elements'
import { Souplesse } from '../../src/persos/deuxieme/affichage/souplesse'
import { CorpsDuPremier } from '../../src/persos/premier/affichage/corps'
import { PERSOS, QUI, type Qui } from '../../src/persos/tous'
import { reglagesDeDepart } from '../../src/reglages'
import type { Ville } from '../../src/ville/elements'

/** Le corps de chaque perso, et ce qui ballotte sur lui quand il bouge. Un nouveau perso a sa ligne ici. */
const CORPS: Readonly<Record<Qui, (moule: Moule) => { corps: Perso; souple?: Souplesse }>> = {
  premier: (moule) => ({ corps: new CorpsDuPremier(moule) }),
  deuxieme(moule) {
    const corps = new CorpsCommun(moule)
    return { corps, souple: new Souplesse(corps) }
  },
}
/** Le socle rond où ils se tiennent, et rien autour. */
const SOCLE: Ville = {
  nom: 'Socle',
  elements: [{ forme: 'cylindre', x: 0, y: -0.12, z: 0, rayon: 0.62, hauteur: 0.12, matiere: 'sol' }],
  peintures: [],
  depart: { x: 0, y: 0, z: 0, cap: 0 },
  fond: -100,
  brume: -200,
}
/** Un objectif long, comme sur un dessin en trois vues. */
const OUVERTURE = 14
const ANGLES: Record<string, number> = { face: 0, 'trois-quarts': -0.75, profil: -Math.PI / 2, dos: Math.PI }
/** Le milieu de l'image et la hauteur qu'elle couvre, en mètres. */
const CADRES: Record<string, { haut: number; large: number }> = {
  entier: { haut: 0.9, large: 2.15 },
  tete: { haut: 1.5, large: 0.56 },
  buste: { haut: 1.2, large: 0.85 },
  jambes: { haut: 0.5, large: 1.15 },
  pieds: { haut: 0.14, large: 0.5 },
}
const RALENTI = 0.2

/** D'où on les regarde : le même angle et le même cadre pour tous. */
const regard = { tour: ANGLES['trois-quarts']!, hausse: 0.06, haut: CADRES.entier!.haut, cote: 0, large: CADRES.entier!.large }
const reglages = reglagesDeDepart()
const AUCUN = sansEclair()

/** Un perso sur son socle, dans son cadre à lui. */
class Modele {
  private readonly oeil = new THREE.PerspectiveCamera(OUVERTURE, 1, 0.1, 300)
  private readonly mixeur: THREE.AnimationMixer
  private readonly corps: Perso
  private readonly souple: Souplesse | undefined
  private action: THREE.AnimationAction | null = null

  constructor(
    readonly qui: Qui,
    readonly cadre: HTMLElement,
    readonly toile: HTMLCanvasElement,
    readonly moule: Moule,
    private readonly rendu: Rendu,
  ) {
    const { corps, souple } = CORPS[qui](moule)
    this.corps = corps
    this.souple = souple
    this.mixeur = new THREE.AnimationMixer(corps.modele)
    rendu.ouvrir().habiter(corps)
  }

  static async ouvrir(qui: Qui): Promise<Modele> {
    const { nom, apparence } = PERSOS[qui]
    const moule = await Moule.entier(apparence, await mouvementsDeBase())
    const toile = creer('canvas', { 'aria-label': nom })
    return new Modele(qui, creer('figure', {}, toile, creer('figcaption', {}, nom)), toile, moule, new Rendu(toile, SOCLE, 'haute'))
  }

  /** Un mouvement qu'il n'a pas le laisse dans la pose de son dessin. */
  jouer(nom: string): void {
    this.mixeur.stopAllAction()
    const geste = this.moule.animations.get(nom)
    this.action = geste ? this.mixeur.clipAction(geste).play() : null
  }

  ajuster(): void {
    const { clientWidth, clientHeight } = this.toile
    if (clientWidth === 0 || clientHeight === 0) return
    this.rendu.redimensionner(clientWidth, clientHeight, Math.min(devicePixelRatio, 2))
    this.oeil.aspect = clientWidth / clientHeight
  }

  dessiner(dt: number, temps: number): void {
    if (this.cadre.hidden) return
    if (this.action) this.mixeur.update(dt)
    if (!this.action) this.souple?.oublier()
    this.corps.place.updateMatrixWorld(true)
    if (this.action) this.souple?.avancer(dt)
    const { oeil } = this
    const { tour, hausse, haut, cote } = regard
    // Un écran étroit recule jusqu'à le voir en entier.
    const large = regard.large * Math.max(1, 0.56 / oeil.aspect)
    const distance = large / 2 / Math.tan((OUVERTURE * Math.PI) / 360)
    const [s, c] = [Math.sin(tour), Math.cos(tour)]
    const [x, z] = [c * cote, -s * cote]
    oeil.near = Math.max(0.05, distance - 4)
    oeil.far = distance + 200
    oeil.updateProjectionMatrix()
    oeil.position.set(x + s * Math.cos(hausse) * distance, haut + Math.sin(hausse) * distance, z + c * Math.cos(hausse) * distance)
    oeil.lookAt(x, haut, z)
    oeil.updateMatrixWorld(true)
    this.rendu.dessiner(oeil, { place: this.corps.place.position, entoure: false, eclair: AUCUN }, reglages, temps)
  }
}

const barre = document.querySelector<HTMLElement>('#barre')!
const liste = document.querySelector<HTMLSelectElement>('#geste')!
const pause = document.querySelector<HTMLButtonElement>('#pause')!
const ralenti = document.querySelector<HTMLButtonElement>('#ralenti')!
const allume = (bouton: HTMLElement) => bouton.getAttribute('aria-pressed') === 'true'
const allumer = (bouton: HTMLElement, oui: boolean) => bouton.setAttribute('aria-pressed', String(oui))

async function commencer(): Promise<void> {
  const modeles = await Promise.all(QUI.map((qui) => Modele.ouvrir(qui)))
  document.querySelector('#attente')!.replaceWith(...modeles.map(({ cadre }) => cadre))
  barre.querySelector('[data-choix="qui"]')!.append(...QUI.map((qui) => creer('button', { type: 'button', 'data-valeur': qui }, PERSOS[qui].nom)))
  // Les mouvements de base, puis ceux que chacun est seul à avoir. Sans mouvement, ils tiennent la pose de leur dessin.
  const deBase = [...(await mouvementsDeBase()).animations.keys()]
  const groupe = (nom: string, gestes: readonly string[]) => creer('optgroup', { label: nom }, ...gestes.map((geste) => new Option(geste, geste)))
  liste.append(new Option('Immobile, comme sur le dessin', ''), groupe('Pour tous', deBase))
  for (const { qui, moule } of modeles) {
    const siens = [...moule.animations.keys()].filter((nom) => !deBase.includes(nom))
    if (siens.length > 0) liste.append(groupe(PERSOS[qui].nom, siens))
  }
  let aRefaire = true

  const choisir = (groupe: string, valeur: string | null) => {
    for (const bouton of barre.querySelectorAll<HTMLElement>(`[data-choix="${groupe}"] button`)) allumer(bouton, bouton.dataset.valeur === valeur)
  }
  const montrer = (groupe: string, valeur: string) => {
    choisir(groupe, valeur)
    if (groupe === 'qui') {
      for (const { cadre, qui } of modeles) cadre.hidden = valeur !== 'tous' && qui !== valeur
      for (const modele of modeles) modele.ajuster()
    }
    if (groupe === 'angle') Object.assign(regard, { tour: ANGLES[valeur]!, hausse: valeur === 'trois-quarts' ? 0.06 : 0, cote: 0 })
    if (groupe === 'cadre') Object.assign(regard, CADRES[valeur]!, { cote: 0 })
    aRefaire = true
  }
  for (const groupe of barre.querySelectorAll<HTMLElement>('[data-choix]')) {
    groupe.addEventListener('click', ({ target }) => {
      const valeur = (target as HTMLElement).dataset.valeur
      if (valeur) montrer(groupe.dataset.choix!, valeur)
    })
  }
  montrer('qui', 'tous')
  montrer('angle', 'trois-quarts')
  montrer('cadre', 'entier')

  liste.addEventListener('change', () => {
    for (const modele of modeles) modele.jouer(liste.value)
    allumer(pause, false)
    aRefaire = true
  })
  for (const bouton of [pause, ralenti]) bouton.addEventListener('click', () => allumer(bouton, !allume(bouton)))

  const tourner = (dx: number, dy: number) => {
    regard.tour -= dx * 0.008
    regard.hausse = borner(regard.hausse + dy * 0.006, -1.2, 1.4)
    choisir('angle', null)
    aRefaire = true
  }
  const deplacer = (dx: number, dy: number, hauteur: number) => {
    const metre = regard.large / hauteur
    regard.cote = borner(regard.cote - dx * metre, -1, 1)
    regard.haut = borner(regard.haut + dy * metre, -0.1, 2.1)
    choisir('cadre', null)
    aRefaire = true
  }
  /** S'approche en gardant sous la souris ce qui s'y trouve. `x`, `y` : de -0,5 à 0,5 hauteur d'image depuis le milieu. */
  const approcher = (fois: number, x: number, y: number) => {
    const avant = regard.large
    regard.large = borner(avant * fois, 0.1, 3.2)
    regard.cote = borner(regard.cote + x * (avant - regard.large), -1, 1)
    regard.haut = borner(regard.haut - y * (avant - regard.large), -0.1, 2.1)
    choisir('cadre', null)
    aRefaire = true
  }

  for (const { toile } of modeles) {
    const doigts = new Map<number, { x: number; y: number }>()
    const depuisLeMilieu = (x: number, y: number): [number, number] => {
      const { left, top, width, height } = toile.getBoundingClientRect()
      return [(x - left - width / 2) / height, (y - top - height / 2) / height]
    }
    toile.addEventListener('contextmenu', (evenement) => evenement.preventDefault())
    toile.addEventListener('pointerdown', (evenement) => {
      toile.setPointerCapture(evenement.pointerId)
      doigts.set(evenement.pointerId, { x: evenement.clientX, y: evenement.clientY })
    })
    toile.addEventListener('pointermove', (evenement) => {
      const avant = doigts.get(evenement.pointerId)
      if (!avant) return
      const ici = { x: evenement.clientX, y: evenement.clientY }
      const [dx, dy] = [ici.x - avant.x, ici.y - avant.y]
      const autre = [...doigts].find(([numero]) => numero !== evenement.pointerId)?.[1]
      if (autre) {
        const ecart = (a: { x: number; y: number }) => Math.hypot(a.x - autre.x, a.y - autre.y)
        approcher(ecart(avant) / Math.max(1, ecart(ici)), ...depuisLeMilieu((ici.x + autre.x) / 2, (ici.y + autre.y) / 2))
        deplacer(dx / 2, dy / 2, toile.clientHeight)
      } else if (evenement.buttons & 6 || evenement.shiftKey) deplacer(dx, dy, toile.clientHeight)
      else tourner(dx, dy)
      doigts.set(evenement.pointerId, ici)
    })
    for (const fin of ['pointerup', 'pointercancel'] as const) toile.addEventListener(fin, ({ pointerId }) => doigts.delete(pointerId))
    toile.addEventListener(
      'wheel',
      (evenement) => {
        evenement.preventDefault()
        approcher(Math.exp(borner(evenement.deltaY, -120, 120) * 0.0016), ...depuisLeMilieu(evenement.clientX, evenement.clientY))
      },
      { passive: false },
    )
  }

  new ResizeObserver(() => {
    for (const modele of modeles) modele.ajuster()
    aRefaire = true
  }).observe(document.querySelector('#scene')!)

  let avant = performance.now()
  const image = (maintenant: number) => {
    requestAnimationFrame(image)
    const dt = Math.min(0.05, (maintenant - avant) / 1000)
    avant = maintenant
    const bouge = liste.value !== '' && !allume(pause)
    if (!bouge && !aRefaire) return
    aRefaire = false
    // Le soleil suit le regard : quel que soit l'angle, ils sont éclairés pareil.
    reglages.dessin.soleil = (regard.tour * 180) / Math.PI + 38
    for (const modele of modeles) modele.dessiner(bouge ? dt * (allume(ralenti) ? RALENTI : 1) : 0, 0)
  }
  requestAnimationFrame(image)
}

commencer().catch((erreur: unknown) => {
  document.querySelector('#attente')!.textContent = 'La 3D n’a pas pu démarrer sur cet appareil.'
  console.error(erreur)
})
