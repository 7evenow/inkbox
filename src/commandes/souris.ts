import type { Action, Agir } from './commandes'

/** Radians par pixel de souris. */
const VITESSE = 0.0024
/** Un à-coup plus grand vient du navigateur, pas de la main. */
const ECART_MAX = 150
/** Autour de la capture, le navigateur envoie parfois un faux mouvement : délais de silence, en millisecondes. */
const SILENCE = { demande: 400, capture: 80 }
/** Largeur de la bande, au bord de l'écran, qui fait tourner le regard quand la souris n'est pas capturée. */
const BORD = 0.12
const VITESSE_AU_BORD = 2.4

/** Ce que fait chaque bouton, par son numéro. */
const BOUTONS: Partial<Record<number, 'frappe' | 'arme' | 'contre'>> = { 0: 'frappe', 1: 'contre', 2: 'arme' }
/** Un coup de molette compte une fois : le temps mort avant le suivant, en millisecondes. */
const MOLETTE = 250

/**
 * Le regard à la souris, les coups rapides au clic gauche, l'arme au clic droit, la molette pour en changer, et son clic pour se couvrir ou contrer. Un clic la capture ; si le navigateur refuse,
 * elle guide quand même le regard, et il continue de tourner quand elle touche le bord de l'écran.
 */
export class Souris {
  /** Vrai quand le panneau est ouvert : la souris sert alors aux curseurs. */
  libre = true
  /** Appelé quand la souris n'est plus capturée sans que le jeu l'ait demandé : le joueur a fait Échap. */
  quandPerdue: () => void = () => {}
  private relachee = false
  private ecouteDes = 0
  private lacet = 0
  private tangage = 0
  private auBord = 0
  private bouton = false
  /** Les boutons gardés, qui servent à se battre. */
  private readonly gardes = new Set<Action>()
  private molette = -Infinity
  /** Ce clic ne fait que reprendre la souris, perdue un instant. Là où elle ne se capture jamais, chaque clic compte. */
  private dejaCapturee = false
  private reprend = false

  constructor(
    private readonly scene: HTMLElement,
    agir: Agir,
  ) {
    scene.addEventListener('pointerdown', (evenement) => {
      if (evenement.pointerType !== 'mouse') return
      this.bouton = true
      this.reprend = this.dejaCapturee && !this.capturee
      if (!this.libre) this.capturer()
    })
    // `pointerdown` ne dit rien d'un second bouton pressé pendant que le premier est tenu ; `mousedown`, si.
    scene.addEventListener('mousedown', (evenement) => {
      const { button } = evenement
      const action = BOUTONS[button]
      // Le clic de la molette ferait défiler la page.
      if (button === 1) evenement.preventDefault()
      if (action && !this.libre && !this.reprend && agir(action)) this.gardes.add(action)
    })
    addEventListener('mouseup', ({ button }) => {
      const action = BOUTONS[button]
      if (action) this.gardes.delete(action)
    })
    scene.addEventListener('contextmenu', (evenement) => evenement.preventDefault())
    // Ctrl sert à glisser : avec la molette, il agrandirait la page.
    scene.addEventListener(
      'wheel',
      (evenement) => {
        if (evenement.ctrlKey) evenement.preventDefault()
        const { timeStamp } = evenement
        if (this.libre || evenement.deltaY === 0) return
        // Un pavé tactile en envoie des dizaines de suite : elles comptent ensemble.
        if (timeStamp - this.molette > MOLETTE) agir('changer')
        this.molette = timeStamp
      },
      { passive: false },
    )
    addEventListener('pointerup', () => (this.bouton = false))
    addEventListener('blur', () => {
      this.bouton = false
      this.gardes.clear()
      this.auBord = 0
    })
    document.addEventListener('mouseleave', () => (this.auBord = 0))
    document.addEventListener('pointerlockchange', () => {
      this.ecouteDes = performance.now() + SILENCE.capture
      if (this.capturee) this.dejaCapturee = true
      if (!this.capturee && !this.relachee && document.hasFocus()) this.quandPerdue()
      this.relachee = false
    })
    addEventListener('mousemove', (evenement) => this.bouger(evenement))
  }

  get capturee(): boolean {
    return document.pointerLockElement === this.scene
  }

  get frappeGardee(): boolean {
    return this.gardes.has('frappe') && !this.libre
  }

  get armeGardee(): boolean {
    return this.gardes.has('arme') && !this.libre
  }

  get contreGarde(): boolean {
    return this.gardes.has('contre') && !this.libre
  }

  /** Doit être appelée pendant un clic ou un appui. Un refus n'est pas une erreur. */
  capturer(): void {
    if (this.capturee || !matchMedia('(pointer: fine)').matches) return
    this.ecouteDes = performance.now() + SILENCE.demande
    try {
      const promesse = this.scene.requestPointerLock() as Promise<void> | undefined
      promesse?.catch(() => {})
    } catch {
      // Capture interdite ici : le regard libre prend le relais.
    }
  }

  relacher(): void {
    if (!this.capturee) return
    this.relachee = true
    document.exitPointerLock()
  }

  /** Le mouvement depuis la dernière image. */
  relever(dt: number): { lacet: number; tangage: number } {
    const tour = this.capturee || this.libre ? 0 : this.auBord * VITESSE_AU_BORD * dt
    const regard = { lacet: this.lacet + tour, tangage: this.tangage }
    this.lacet = this.tangage = 0
    return regard
  }

  private bouger(evenement: MouseEvent): void {
    if (evenement.timeStamp < this.ecouteDes) return
    // Panneau ouvert : on tourne le regard en gardant le bouton appuyé sur la scène.
    const guide = this.capturee || (this.libre ? this.bouton : evenement.target === this.scene)
    this.auBord = guide && !this.capturee && !this.libre ? versLeBord(evenement.clientX / innerWidth) : 0
    const { movementX: dx, movementY: dy } = evenement
    if (!guide || Math.abs(dx) > ECART_MAX || Math.abs(dy) > ECART_MAX) return
    this.lacet -= dx * VITESSE
    this.tangage += dy * VITESSE
  }
}

/** De 1 au bord gauche à -1 au bord droit, 0 partout ailleurs. `place` : de 0 à 1, sur la largeur. */
function versLeBord(place: number): number {
  if (place < BORD) return 1 - place / BORD
  return place > 1 - BORD ? (1 - place) / BORD - 1 : 0
}
