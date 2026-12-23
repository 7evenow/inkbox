import * as THREE from 'three'
import { angleCourt, approcher, borner, lisser, melanger, palier } from '../commun/maths'
import type { Reglages } from '../reglages'
import type { Evenement } from '../simulation/jeu'
import type { InfosGeste, Perso } from './perso'
import type { Vue } from './vue'

/** Les quatre allures, de l'arrêt au sprint : la vitesse du jeu à laquelle chacune se voit seule. */
const ALLURES = [
  { nom: 'Repos', vitesse: 0.2 },
  { nom: 'Marche', vitesse: 2.4 },
  { nom: 'Course', vitesse: 5.5 },
  { nom: 'Sprint', vitesse: 11.8 },
] as const

/**
 * Les moments clés d'un saut dans son animation, de 0 à 1 :
 * il quitte le sol, il est au sommet, il retombe, ses pieds touchent, il s'est relevé.
 */
const SAUTS = {
  'Saut en course': { envol: 0.18, sommet: 0.45, descente: 0.66, touche: 0.77, fin: 0.97 },
  'Saut en course (miroir)': { envol: 0.18, sommet: 0.45, descente: 0.66, touche: 0.77, fin: 0.97 },
  Saut: { envol: 0.27, sommet: 0.45, descente: 0.6, touche: 0.69, fin: 0.96 },
} as const
type NomDeSaut = keyof typeof SAUTS

/** Au-dessus de cette vitesse, il saute d'un pied sur l'autre. En dessous, à pieds joints. */
const SAUT_COURU = 3
/** Temps avant de toucher le sol auquel il tend les jambes. */
const PREPARATION = 0.13
/** Sans bouger pendant ce temps, il s'impatiente. */
const PATIENCE = 6
/** Il repart d'un demi-tour en poussant sur le pied qui freinait : le gauche, à ce moment de la foulée. */
const POUSSEE = 0.2

/** Une animation du modèle : son poids dans la pose, et où elle en est. */
class Piste {
  poids = 0
  but = 0
  /** Position dans l'animation, de 0 à 1. */
  place = 0

  constructor(
    readonly action: THREE.AnimationAction,
    readonly duree: number,
  ) {
    action.play()
    action.timeScale = 0
    action.setEffectiveWeight(0)
  }

  boucler(dt: number): void {
    this.place = (this.place + dt / this.duree) % 1
  }
}

/**
 * Anime le perso à partir de ce que fait le jeu, sans jamais le modifier.
 * Les animations du modèle donnent la pose ; des ressorts ajoutent l'inclinaison, l'écrasement et le regard.
 */
export class Gestes {
  private readonly mixeur: THREE.AnimationMixer
  private readonly pistes = new Map<string, Piste>()
  private readonly infos: Record<string, InfosGeste>
  private readonly inclinaison = new THREE.Group()
  private readonly corps = new THREE.Group()
  private readonly regard: { os: THREE.Object3D; part: number; pose: THREE.Quaternion }[]

  /** Où en sont ses pas, de 0 à 1 : le pied gauche touche à 0, le droit à 0,5. */
  private phase = 0
  private saut: NomDeSaut = 'Saut'
  private vole = false
  private depuisReception = Infinity
  private depuisDemiTour = Infinity
  private immobile = 0

  /** De combien il penche, à sa gauche et vers l'avant. */
  private roulis = 0
  private tangage = 0
  private cote = 0
  /** De combien il tourne la tête, à sa gauche. */
  private coup = 0
  private avantCap = 0
  private avantVx = 0
  private avantVz = 0
  /** Écrasement : positif quand il se tasse, négatif quand il s'étire. */
  private tasse = 0
  private vitesseTasse = 0

  constructor(perso: Perso) {
    // place > inclinaison > corps > modèle : chaque effet a son propre étage.
    perso.place.add(this.inclinaison)
    this.inclinaison.add(this.corps)
    this.corps.add(perso.modele)
    this.infos = perso.infos
    this.mixeur = new THREE.AnimationMixer(perso.modele)

    const animations = new Map(perso.animations.map((animation) => [animation.name, animation]))
    const course = animations.get('Saut en course')
    if (course) animations.set('Saut en course (miroir)', enMiroir(course))
    for (const nom of [...ALLURES.map((allure) => allure.nom), 'Attente', 'Frein', 'Chute', ...Object.keys(SAUTS)]) {
      const animation = animations.get(nom)
      if (!animation) throw new Error(`Animation introuvable : ${nom}`)
      const moments = SAUTS[nom as NomDeSaut]
      if (moments) garderAuSol(animation, moments.envol, moments.touche)
      this.pistes.set(nom, new Piste(this.mixeur.clipAction(animation), animation.duration))
    }
    this.regard = [
      { nom: 'torse', part: 0.45 },
      { nom: 'tete', part: 0.55 },
    ].map(({ nom, part }) => ({ os: perso.os(nom), part, pose: perso.os(nom).quaternion.clone() }))
  }

  /** Un saut ou une réception doit se voir dès l'image suivante. */
  reagir(evenement: Evenement, vue: Vue): void {
    if (evenement.nom === 'saut') {
      this.quitterLeSol(vue, 0)
      this.vitesseTasse -= 1.9
    } else if (evenement.nom === 'reception') {
      this.depuisReception = 0
      this.vitesseTasse += borner(evenement.choc * 0.24, 0.6, 4.2)
      this.piste(this.saut).place = SAUTS[this.saut].touche
      // Le saut couru retombe sur le pied droit, son miroir sur le gauche.
      this.phase = this.saut === 'Saut en course (miroir)' ? 0.02 : 0.52
    } else {
      this.tasse = 0.16
      this.vitesseTasse = 0
      this.avantCap = vue.cap
      this.avantVx = this.avantVz = 0
    }
  }

  avancer(vue: Vue, reglages: Reglages, dt: number): void {
    for (const piste of this.pistes.values()) piste.but = 0
    this.depuisReception += dt
    this.immobile = vue.auSol && vue.vitesse < 0.1 && vue.force === 0 ? this.immobile + dt : 0
    if (vue.auSol) this.courir(vue, reglages, dt)
    else this.voler(vue, reglages, dt)
    this.fondre(reglages.perso.fondu, dt)

    // Le regard s'ajoute à la pose du modèle : on la remet au propre avant chaque image.
    for (const { os, pose } of this.regard) os.quaternion.copy(pose)
    this.mixeur.update(0)
    for (const { os, pose } of this.regard) pose.copy(os.quaternion)

    this.pencher(vue, reglages, dt)
    this.tasser(reglages, dt)
  }

  private courir(vue: Vue, reglages: Reglages, dt: number): void {
    const { vitesse } = vue
    this.vole = false
    if (vue.demiTour) this.depuisDemiTour = 0
    else {
      if (this.depuisDemiTour === 0) this.phase = POUSSEE
      this.depuisDemiTour += dt
    }
    // Après un demi-tour, il se jette dans la course sans repasser par la marche.
    const relance = palier(0.3, 0.15, this.depuisDemiTour) * vue.force
    const allure = Math.max(vitesse, relance * ALLURES[2].vitesse)

    // Un mélange des deux allures voisines, les pieds en rythme.
    let cadence = 0
    ALLURES.forEach(({ nom, vitesse: ici }, i) => {
      const avant = ALLURES[i - 1]?.vitesse
      const apres = ALLURES[i + 1]?.vitesse
      const piste = this.piste(nom)
      if (allure < ici) piste.but = avant === undefined ? 1 : borner((allure - avant) / (ici - avant), 0, 1)
      else piste.but = apres === undefined ? 1 : borner((apres - allure) / (apres - ici), 0, 1)
      if (nom === 'Repos') return
      // Ses jambes suivent sa vitesse, jusqu'à une cadence limite : au-delà, ses bonds s'allongent.
      cadence += (piste.but * Math.min(reglages.perso.cadence, vitesse / this.infos[nom]!.vitesse)) / piste.duree
    })
    this.phase = (this.phase + cadence * dt) % 1
    for (const nom of ['Marche', 'Course', 'Sprint']) this.piste(nom).place = this.phase
    this.piste('Repos').boucler(dt)

    // Il freine : le corps en arrière, tant qu'il glisse encore.
    if (vue.demiTour) this.remplacer('Frein', 1)
    else if (vue.force === 0) this.remplacer('Frein', palier(0.4, 2, vitesse))
    this.piste('Frein').boucler(dt)

    this.attendre()
    this.seRelever(vue, dt)
  }

  /** Au bout d'un moment sans bouger, il s'impatiente, puis se remet au repos. */
  private attendre(): void {
    if (this.immobile < PATIENCE) return
    const attente = this.piste('Attente')
    const depuis = (this.immobile - PATIENCE) % (PATIENCE + attente.duree)
    if (depuis > attente.duree) return
    attente.place = depuis / attente.duree
    this.remplacer('Attente', 1)
  }

  /** La réception prolonge le saut : il plie les jambes, puis repart. */
  private seRelever(vue: Vue, dt: number): void {
    if (this.depuisReception > 0.6) return
    const piste = this.piste(this.saut)
    const enCourse = vue.vitesse > SAUT_COURU || vue.force > 0
    piste.place = Math.min(SAUTS[this.saut].fin, piste.place + (dt * (enCourse ? 1.25 : 1)) / piste.duree)
    // En courant, la course reprend presque tout de suite. À l'arrêt, il finit son geste.
    this.remplacer(this.saut, enCourse ? palier(0.16, 0.03, this.depuisReception) : palier(0.42, 0.28, this.depuisReception))
  }

  /** `depart` : où commencer entre l'envol (0) et le sommet (1). */
  private quitterLeSol(vue: Vue, depart: number): void {
    this.vole = true
    this.depuisReception = this.depuisDemiTour = Infinity
    if (vue.vitesse < SAUT_COURU) this.saut = 'Saut'
    // Il part du pied qui touche le sol à ce moment-là.
    else this.saut = this.phase < 0.42 || this.phase > 0.92 ? 'Saut en course' : 'Saut en course (miroir)'
    const { envol, sommet } = SAUTS[this.saut]
    this.piste(this.saut).place = melanger(envol, sommet, depart)
  }

  private voler(vue: Vue, reglages: Reglages, dt: number): void {
    if (!this.vole) this.quitterLeSol(vue, 0.7)
    const { envol, sommet, descente, touche } = SAUTS[this.saut]
    const piste = this.piste(this.saut)

    // La pose suit la vitesse verticale : groupé au sommet, puis les jambes tendues vers le sol.
    const elan = vue.vy / Math.max(1, reglages.saut.impulsion)
    const pose = elan > 0 ? melanger(sommet, envol + 0.05, Math.min(1, elan)) : melanger(sommet, descente, Math.min(1, -elan))
    const avantLeSol = vue.vy < -1 ? vue.hauteur / -vue.vy : Infinity
    const prepare = palier(PREPARATION, 0.02, avantLeSol)
    // Elle ne revient jamais en arrière et ne saute aucune image.
    piste.place = approcher(piste.place, Math.max(piste.place, melanger(pose, touche, prepare)), 4.5 * dt)

    // Une longue chute a sa propre pose, les bras écartés.
    const longue = palier(9.5, 15, -vue.vy) * (1 - prepare)
    piste.but = 1 - longue
    this.piste('Chute').but = longue
    this.piste('Chute').boucler(dt)
  }

  /** Donne une part de la pose à une animation, et réduit les autres d'autant. */
  private remplacer(nom: string, part: number): void {
    for (const piste of this.pistes.values()) piste.but *= 1 - part
    this.piste(nom).but += part
  }

  /** Passe d'une pose à l'autre sans coupure. */
  private fondre(duree: number, dt: number): void {
    let total = 0
    for (const piste of this.pistes.values()) {
      piste.poids = lisser(piste.poids, piste.but, 2.6 / Math.max(0.005, duree), dt)
      if (piste.poids < 0.002) piste.poids = 0
      total += piste.poids
    }
    for (const piste of this.pistes.values()) {
      piste.action.setEffectiveWeight(total > 0 ? piste.poids / total : 0)
      piste.action.time = piste.place * piste.duree
    }
  }

  /** Il penche du côté où il accélère, au départ, au freinage et dans les virages, et il regarde où il va. */
  private pencher(vue: Vue, reglages: Reglages, dt: number): void {
    if (dt <= 0) return
    const { penche, buste } = reglages.perso
    const tour = angleCourt(vue.cap - this.avantCap)
    const cap = vue.cap - tour / 2
    const ax = (vue.vx - this.avantVx) / dt
    const az = (vue.vz - this.avantVz) / dt
    const devant = borner(ax * Math.sin(cap) + az * Math.cos(cap), -45, 45)
    const cote = borner(ax * Math.cos(cap) - az * Math.sin(cap), -100, 100)
    this.avantCap = vue.cap
    this.avantVx = vue.vx
    this.avantVz = vue.vz

    // Presque à l'arrêt, il ne prend pas de virage : il pivote, et reste penché du même côté de la ville.
    const enVirage = palier(1.5, 4, vue.vitesse)
    const pivot = tour * (1 - enVirage)
    const { tangage, roulis } = this
    this.tangage = tangage * Math.cos(pivot) + roulis * Math.sin(pivot)
    this.roulis = roulis * Math.cos(pivot) - tangage * Math.sin(pivot)

    this.cote = lisser(this.cote, cote * enVirage, 11, dt)
    const versLeCote = Math.atan(this.cote * 0.0087) * (vue.auSol ? 1 : 0.55)
    this.roulis = lisser(this.roulis, borner(versLeCote, -0.62, 0.62) * penche, 13, dt)
    const versLavant = vue.auSol ? borner(devant * 0.0072, -0.3, 0.3) * buste + Math.atan(vue.montee) * 0.35 : 0
    this.tangage = lisser(this.tangage, versLavant, devant > 0 ? 16 : 9, dt)
    this.inclinaison.rotation.set(this.tangage, 0, -this.roulis)

    // Sa tête part avant le corps : dans le virage, ou derrière lui avant un demi-tour.
    const envie = vue.demiTour ? angleCourt(vue.demande - vue.cap) : (tour / dt) * 0.1 * enVirage
    this.coup = lisser(this.coup, borner(envie, -1.4, 1.4), 11, dt)
    for (const { os, part } of this.regard) os.rotateY(borner(this.coup, -0.75, 0.75) * part)
  }

  /** Un ressort qui rebondit un peu : il s'étire au saut et se tasse à la réception. */
  private tasser(reglages: Reglages, dt: number): void {
    const etapes = Math.max(1, Math.ceil(dt * 240))
    for (let i = 0; i < etapes; i++) {
      this.vitesseTasse += (-520 * this.tasse - 26 * this.vitesseTasse) * (dt / etapes)
      this.tasse += this.vitesseTasse * (dt / etapes)
    }
    const force = borner(this.tasse * reglages.perso.souplesse, -0.25, 0.4)
    const large = 1 / Math.sqrt(1 - force)
    this.corps.scale.set(large, 1 - force, large)
  }

  private piste(nom: string): Piste {
    return this.pistes.get(nom)!
  }
}

/**
 * Dans ces animations, le corps monte tout seul pendant le vol. Ici c'est le jeu qui le porte :
 * on garde la pose, sans la montée.
 */
function garderAuSol(animation: THREE.AnimationClip, envol: number, touche: number): void {
  const piste = animation.tracks.find((candidate) => candidate.name === 'racine.position')
  if (!piste) return
  const [debut, fin] = [envol * animation.duration, touche * animation.duration]
  const hauteurs = Array.from(piste.times, (_, i) => piste.values[i * 3 + 1]!)
  const hauteurA = (temps: number): number => {
    const apres = Math.max(1, piste.times.findIndex((t) => t >= temps))
    const [t0, t1] = [piste.times[apres - 1]!, piste.times[apres]!]
    return melanger(hauteurs[apres - 1]!, hauteurs[apres]!, borner((temps - t0) / (t1 - t0), 0, 1))
  }
  const [depart, arrivee] = [hauteurA(debut), hauteurA(fin)]
  piste.times.forEach((temps, i) => {
    if (temps > debut && temps < fin) piste.values[i * 3 + 1] = melanger(depart, arrivee, (temps - debut) / (fin - debut))
  })
}

/** La même animation, la gauche et la droite échangées : il peut partir de l'autre pied. */
function enMiroir(animation: THREE.AnimationClip): THREE.AnimationClip {
  const pistes = animation.tracks.map((piste) => {
    const [os = '', propriete = ''] = piste.name.split('.')
    const copie = piste.clone()
    copie.name = `${os.replace(/[GD]$/, (cote) => (cote === 'G' ? 'D' : 'G'))}.${propriete}`
    const signes = propriete === 'quaternion' ? [1, -1, -1, 1] : propriete === 'position' ? [-1, 1, 1] : [1, 1, 1]
    copie.values = copie.values.map((valeur, i) => valeur * signes[i % signes.length]!)
    return copie
  })
  return new THREE.AnimationClip(`${animation.name} (miroir)`, animation.duration, pistes)
}
