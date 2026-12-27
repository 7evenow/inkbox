import { Branchee, type Etat, type Lue } from '../commandes/branchee'
import type { Appareil, Touche } from '../commandes/touches'
import { avecTouches, creer, trouver } from './elements'

/** Ce qu'il dit de la manette quand quelque chose ne va pas. */
const MANETTE: Record<Etat, string> = {
  aucune: '',
  lue: '',
  inconnue: 'Ta manette est branchée, mais ce navigateur ne la reconnaît pas bien. Essaie avec Chrome ou Edge.',
  interdite: 'Cette page bloque les manettes. Ouvre le jeu dans un onglet à lui.',
}

type Ecran = 'menu' | 'persos' | 'commandes'
type Geste = 'haut' | 'bas' | 'gauche' | 'droite' | 'valider' | 'retour' | 'start'

/** Au clavier : les flèches et ZQSD, lus par leur place. */
const TOUCHES: Readonly<Record<string, Geste>> = {
  ArrowUp: 'haut', KeyW: 'haut', ArrowDown: 'bas', KeyS: 'bas',
  ArrowLeft: 'gauche', KeyA: 'gauche', ArrowRight: 'droite', KeyD: 'droite',
  Enter: 'valider', NumpadEnter: 'valider', Space: 'valider', Escape: 'retour', Backspace: 'retour',
}
/** À la manette, par le numéro du bouton : croix, rond, L1, R1, Options et la croix directionnelle. */
const BOUTONS: Readonly<Record<number, Geste>> = { 0: 'valider', 1: 'retour', 4: 'gauche', 5: 'droite', 9: 'start', 12: 'haut', 13: 'bas', 14: 'gauche', 15: 'droite' }
const SE_REPETENT: ReadonlySet<Geste> = new Set(['haut', 'bas', 'gauche', 'droite'])
/** Un manche compte à partir de là. */
const POUSSE = 0.55
/** Gardée, une direction repart après ce temps, puis à cette cadence, en secondes. */
const [ATTENTE, CADENCE] = [0.4, 0.15]
/** La liste des commandes : de combien elle descend d'un appui, et à quelle vitesse au manche droit, en pixels. */
const [PAR_APPUI, PAR_SECONDE] = [90, 800]

/**
 * L'écran d'accueil : le chargement, puis le menu. Jouer, choisir son perso, lire les commandes.
 * Tout se fait à la manette, au clavier ou à la souris.
 */
export class Accueil {
  readonly racine = trouver('#accueil')
  /** La part de l'écran qu'il couvre. */
  readonly colonne = trouver('.colonne', this.racine)
  /** Appelé quand il change d'écran : la place qu'il prend n'est plus la même. */
  quandChange: () => void = () => {}
  private readonly barre = trouver('.chargement', this.racine)
  private readonly bouton = trouver<HTMLButtonElement>('#jouer')
  private readonly manette = trouver('.manette', this.racine)
  private readonly panne = trouver('.panne', this.racine)
  private readonly invites = trouver('.invites', this.racine)
  private readonly branchee = new Branchee()
  private readonly ecoute = new AbortController()
  private ecran: Ecran = 'menu'
  private choisi: HTMLButtonElement | null = null
  /** Ce qui est tenu à la manette, et dans combien de temps chaque direction repart. */
  private readonly tenus = new Map<Geste, number>()
  /** Les persos, pendant qu'on en choisit un : celui qu'il avait en arrivant, et celui qu'il regarde. */
  private davant: string | undefined
  private regarde: string | undefined
  /** L'appareil dont on lit les commandes. */
  private voir: Appareil = matchMedia('(pointer: coarse)').matches ? 'doigts' : 'clavier'

  private get parti(): boolean {
    return this.racine.classList.contains('parti')
  }

  /** Les persos à choisir, et ce que chacun a à lui. Celui qui est choisi se montre aussitôt à côté. */
  proposerLesPersos(choix: HTMLElement, resumes: Readonly<Record<string, string>>): void {
    trouver('.choix', this.racine).append(choix)
    for (const bouton of this.persos()) {
      const qui = bouton.dataset.qui!
      bouton.dataset.resume = resumes[qui] ?? ''
      // Un premier appui le montre, un second le prend.
      bouton.addEventListener('click', () => {
        if (this.regarde === qui) return this.aller('menu')
        this.regarde = qui
        this.choisir(bouton)
      })
    }
  }

  /** Le perso en jeu : son nom et ce qu'il a, à côté de lui. */
  montrerLePerso(nom: string, resume: string): void {
    trouver('[data-vers="persos"] small', this.racine).textContent = nom
    trouver('.fiche b', this.racine).textContent = nom
    trouver('.fiche span', this.racine).textContent = resume
  }

  /** Les touches du perso choisi, pour chaque appareil. */
  montrerLesTouches(touches: readonly Touche[]): void {
    for (const liste of this.racine.querySelectorAll<HTMLElement>('[data-appareil]')) {
      const aides = touches.map(({ aide }) => aide?.[liste.dataset.appareil as Appareil]).filter((aide) => aide !== undefined)
      liste.replaceChildren(...aides.map(([presse, effet]) => creer('div', {}, creer('dt', {}, ...avecTouches(presse)), creer('dd', {}, ...avecTouches(effet)))))
    }
  }

  /** Tout est prêt : montre le menu, et attend que le joueur se lance. */
  proposer(jouer: () => void): void {
    this.barre.hidden = true
    this.bouton.hidden = false
    this.ecouter()
    this.aller('menu')
    this.bouton.addEventListener(
      'click',
      () => {
        this.bouton.blur()
        this.racine.classList.add('parti')
        this.racine.inert = true
        this.ecoute.abort()
        jouer()
      },
      { once: true },
    )
  }

  /** Le jeu ne peut pas démarrer : dit pourquoi, et propose de réessayer. */
  echouer(raison: string): void {
    this.barre.hidden = this.bouton.hidden = true
    this.panne.hidden = false
    trouver('span', this.panne).textContent = raison
    trouver('button', this.panne).addEventListener('click', () => location.reload())
  }

  /** La manette ne prévient pas : à appeler à chaque image tant qu'on est à l'accueil. `dt` en secondes. */
  lire(dt: number): void {
    if (this.parti) return
    const lue = this.branchee.lire()
    const panne = MANETTE[this.branchee.etat]
    if (this.manette.textContent !== panne) this.manette.textContent = panne
    const gestes = lue ? gestesDe(lue) : new Set<Geste>()
    const vers = lue?.axes[3] ?? 0
    if (gestes.size > 0 || Math.abs(vers) > POUSSE) this.seServirDe('manette')
    if (this.ecran === 'commandes' && Math.abs(vers) > 0.2) this.defiler(vers * PAR_SECONDE * dt)
    for (const geste of this.tenus.keys()) if (!gestes.has(geste)) this.tenus.delete(geste)
    for (const geste of gestes) {
      const reste = this.tenus.get(geste)
      if (reste === undefined) this.tenus.set(geste, ATTENTE)
      else if (!SE_REPETENT.has(geste) || reste > dt) {
        this.tenus.set(geste, reste - dt)
        continue
      } else this.tenus.set(geste, CADENCE)
      this.faire(geste)
      if (this.parti) return
    }
  }

  private ecouter(): void {
    const { signal } = this.ecoute
    addEventListener(
      'keydown',
      (evenement) => {
        if (evenement.ctrlKey || evenement.metaKey || evenement.altKey) return
        this.seServirDe('clavier')
        const geste = TOUCHES[evenement.code]
        if (!geste) return
        // Sur un bouton, le navigateur clique de lui-même avec Entrée et Espace.
        if (geste === 'valider' && evenement.target instanceof HTMLButtonElement) return
        evenement.preventDefault()
        if (geste !== 'valider' || !evenement.repeat) this.faire(geste)
      },
      { signal },
    )
    addEventListener('pointerdown', ({ pointerType }) => pointerType === 'mouse' && this.seServirDe('clavier'), { signal })
    for (const bouton of this.racine.querySelectorAll('button')) {
      for (const moment of ['pointerenter', 'focus']) bouton.addEventListener(moment, () => this.marquer(bouton), { signal })
    }
    for (const bouton of this.racine.querySelectorAll<HTMLButtonElement>('[data-vers]')) {
      bouton.addEventListener('click', () => this.aller(bouton.dataset.vers as Ecran), { signal })
    }
    for (const bouton of this.racine.querySelectorAll<HTMLButtonElement>('button[data-voir]')) {
      bouton.addEventListener('click', () => this.montrerLAppareil(bouton.dataset.voir as Appareil), { signal })
    }
    for (const bouton of this.racine.querySelectorAll<HTMLButtonElement>('.retour')) bouton.addEventListener('click', () => this.aller('menu'), { signal })
  }

  private faire(geste: Geste): void {
    if (geste === 'retour') return this.revenir()
    if (geste === 'start' && this.ecran === 'menu') return this.bouton.click()
    if (geste === 'valider' || geste === 'start') return this.choisi?.click()
    const sens = geste === 'haut' || geste === 'gauche' ? -1 : 1
    const vertical = geste === 'haut' || geste === 'bas'
    if (this.ecran === 'commandes') {
      if (vertical) this.defiler(sens * PAR_APPUI)
      else this.deplacer(sens)
    } else if (vertical || this.ecran === 'persos') this.deplacer(sens)
  }

  /** En sortant du choix du perso par là, il reprend celui d'avant. */
  private revenir(): void {
    if (this.ecran === 'persos' && this.davant !== this.regarde) {
      this.regarde = undefined
      this.persos().find((bouton) => bouton.dataset.qui === this.davant)?.click()
    }
    this.aller('menu')
  }

  private aller(ecran: Ecran): void {
    const davant = this.ecran
    this.ecran = ecran
    this.racine.dataset.ecran = ecran
    for (const page of this.racine.querySelectorAll<HTMLElement>('.ecran')) page.hidden = page.dataset.ecran !== ecran
    if (ecran === 'persos') {
      const actuel = this.persos().find((bouton) => bouton.getAttribute('aria-pressed') === 'true')
      this.davant = this.regarde = actuel?.dataset.qui
      if (actuel) this.choisir(actuel)
    } else if (ecran === 'commandes') {
      this.montrerLAppareil(this.voir === 'doigts' ? 'doigts' : document.documentElement.classList.contains('a-la-manette') ? 'manette' : 'clavier')
      this.defiler(-Infinity)
    } else {
      this.regarde = undefined
      const retour = this.racine.querySelector<HTMLButtonElement>(`[data-vers="${davant}"]`)
      this.choisir(retour ?? this.bouton)
    }
    this.direLesInvites()
    this.quandChange()
  }

  private persos(): HTMLButtonElement[] {
    return [...this.racine.querySelectorAll<HTMLButtonElement>('button[data-qui]')]
  }

  /** Les boutons entre lesquels on se déplace, sur cet écran. */
  private boutons(): HTMLButtonElement[] {
    if (this.ecran === 'persos') return this.persos()
    const lesquels = this.ecran === 'menu' ? '.menu button' : 'button[data-voir]'
    return [...this.racine.querySelectorAll<HTMLButtonElement>(lesquels)]
  }

  private deplacer(sens: number): void {
    const boutons = this.boutons()
    const ici = this.choisi ? boutons.indexOf(this.choisi) : -1
    const suivant = boutons[ici < 0 ? 0 : (ici + sens + boutons.length) % boutons.length]
    if (!suivant || suivant === this.choisi) return
    this.choisir(suivant)
    // Un perso ou un appareil se montre dès qu'on passe dessus.
    if (this.ecran !== 'menu') suivant.click()
  }

  private choisir(bouton: HTMLButtonElement): void {
    this.marquer(bouton)
    bouton.focus({ preventScroll: true })
  }

  private marquer(bouton: HTMLButtonElement): void {
    this.choisi?.classList.remove('choisi')
    this.choisi = bouton
    bouton.classList.add('choisi')
  }

  private montrerLAppareil(appareil: Appareil): void {
    this.voir = appareil
    this.racine.dataset.voir = appareil
    for (const bouton of this.racine.querySelectorAll<HTMLButtonElement>('button[data-voir]')) {
      const oui = bouton.dataset.voir === appareil
      bouton.setAttribute('aria-pressed', String(oui))
      if (oui) this.choisir(bouton)
    }
  }

  private defiler(de: number): void {
    const liste = trouver('.defile-aide', this.racine)
    liste.scrollTop = Math.max(0, liste.scrollTop + de)
  }

  /** La page suit l'appareil dont on vient de se servir. */
  private seServirDe(appareil: 'clavier' | 'manette'): void {
    const { classList } = document.documentElement
    if (classList.contains('a-la-manette') === (appareil === 'manette')) return
    classList.toggle('a-la-manette', appareil === 'manette')
    this.direLesInvites()
  }

  /** En bas de l'écran : quoi presser. */
  private direLesInvites(): void {
    const manette = document.documentElement.classList.contains('a-la-manette')
    const invites = [manette ? '[A][✕] Valider' : '[Entrée] Valider']
    if (this.ecran !== 'menu') invites.push(manette ? '[B][○] Retour' : '[Échap] Retour')
    if (this.ecran === 'commandes') invites.push(manette ? 'Manche droit : faire défiler' : '[↑][↓] Faire défiler')
    this.invites.replaceChildren(...invites.map((invite) => creer('span', {}, ...avecTouches(invite))))
  }
}

/** Ce que demande cette manette à cet instant. */
function gestesDe({ axes, buttons }: Lue): Set<Geste> {
  const gestes = new Set<Geste>()
  buttons.forEach((bouton, numero) => {
    const geste = BOUTONS[numero]
    if (geste && (bouton.pressed || bouton.value > 0.5)) gestes.add(geste)
  })
  const [x = 0, y = 0] = axes
  if (Math.abs(y) > POUSSE) gestes.add(y < 0 ? 'haut' : 'bas')
  else if (Math.abs(x) > POUSSE) gestes.add(x < 0 ? 'gauche' : 'droite')
  return gestes
}
