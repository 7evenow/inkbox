import { enTexte, estChange, lister, type Reglage, type Tiroir } from '../reglages'
import { creer, icone, trouver } from './elements'
import type { Morceau } from './interrupteur'

const REMETTRE = 'M5 12a7 7 0 1 0 2.4-5.3M5 4v4h4'
/** Le temps du jeu reste sous la main, quel que soit le groupe affiché. */
const TOUJOURS_LA = 'temps'
/** Là où le perso en jeu ajoute ses choix. */
const LE_PERSO = 'perso'

interface Ligne extends Morceau {
  readonly reglage: Reglage
}

/** Ce que le panneau dit au jeu. */
export interface Suites {
  /** Un réglage vient de changer : à garder pour la prochaine visite. */
  garder(): void
  quandOuvert(ouvert: boolean): void
}

/** Le panneau de réglages. Il se construit à partir des fiches, et chaque curseur agit pendant qu'on joue. Les réglages du perso en jeu ont leurs propres onglets. */
export class Panneau {
  readonly racine = trouver('#panneau')
  private readonly onglets = trouver('#communs', this.racine)
  private readonly siens = trouver('#siens', this.racine)
  private readonly liste = trouver('.liste', this.racine)
  private readonly bilan = trouver('.bilan', this.racine)
  private readonly boutonCopier = trouver<HTMLButtonElement>('#copier')
  private readonly boutonRemettre = trouver<HTMLButtonElement>('#remettre')
  private readonly copie = trouver<HTMLTextAreaElement>('#copie')
  /** Tous les réglages affichés, puis ceux qui ne sont qu'au perso en jeu. */
  private readonly communes: readonly Ligne[]
  private siennes: readonly Ligne[] = []
  private readonly ajouts: readonly Morceau[]
  private sesChoix: readonly Morceau[] = []
  private readonly placeDeSesChoix = creer('div')
  /** Les valeurs d'avant « Tout remettre », pour pouvoir revenir en arrière. */
  private avant: number[] | null = null

  /** `ajouts` : ce qui s'ajoute en haut d'un groupe, avant ses curseurs. */
  constructor(
    base: Tiroir,
    ajouts: Readonly<Record<string, readonly Morceau[]>>,
    private readonly suites: Suites,
  ) {
    this.ajouts = Object.values(ajouts).flat()
    this.communes = this.construire(base, this.onglets, (groupe) => [...(ajouts[groupe] ?? []).map(({ racine }) => racine), ...(groupe === LE_PERSO ? [this.placeDeSesChoix] : [])])
    this.choisir(Object.keys(base.groupes)[0]!)
    this.compter()

    trouver('.fermer', this.racine).addEventListener('click', () => this.fermer())
    this.boutonRemettre.addEventListener('click', () => this.remettreOuReprendre())
    this.boutonCopier.addEventListener('click', () => void this.copier())
  }

  /** Un perso entre en jeu : ses réglages et ses choix remplacent ceux du précédent. */
  donner(nom: string, tiroir: Tiroir, choix: readonly Morceau[]): void {
    const regardait = [...trouver('[role="tablist"]', this.siens).children].some((onglet) => onglet.getAttribute('aria-selected') === 'true')
    for (const { reglage } of this.siennes) document.getElementById(`page-${idDe(reglage.groupe)}`)?.remove()
    const onglets = creer('div', { role: 'tablist', 'aria-label': `Réglages : ${nom}` })
    this.siennes = this.construire(tiroir, onglets, () => [])
    this.siens.replaceChildren(creer('h3', {}, nom), onglets)
    this.siens.hidden = this.siennes.length === 0
    this.sesChoix = choix
    this.placeDeSesChoix.replaceChildren(...choix.map(({ racine }) => racine))
    this.avant = null
    if (regardait) this.choisir(LE_PERSO)
    this.compter()
    this.relire()
  }

  get ouvert(): boolean {
    return !this.racine.inert
  }

  ouvrir(): void {
    if (this.ouvert) return
    this.racine.inert = false
    this.suites.quandOuvert(true)
  }

  fermer(): void {
    if (!this.ouvert) return
    this.racine.inert = true
    this.copie.hidden = true
    this.suites.quandOuvert(false)
  }

  basculer(): void {
    if (this.ouvert) this.fermer()
    else this.ouvrir()
  }

  /** À appeler quand une valeur a changé sans passer par le panneau. */
  relire(): void {
    for (const morceau of [...this.lignes, ...this.ajouts, ...this.sesChoix]) morceau.montrer()
  }

  private get lignes(): readonly Ligne[] {
    return [...this.communes, ...this.siennes]
  }

  /** Un onglet et une page par groupe de ce tiroir. `ajouts` : ce qui passe avant ses curseurs. */
  private construire(tiroir: Tiroir, onglets: HTMLElement, ajouts: (groupe: string) => readonly HTMLElement[]): readonly Ligne[] {
    const lignes = lister(tiroir).map((reglage) => this.construireLigne(reglage))
    for (const groupe of new Set(lignes.map(({ reglage }) => reglage.groupe))) {
      const siennes = lignes.filter(({ reglage }) => reglage.groupe === groupe)
      const racines = siennes.map(({ racine }) => racine)
      if (groupe === TOUJOURS_LA) {
        trouver('.temps', this.racine).append(...racines)
        continue
      }
      const id = idDe(groupe)
      const page = creer('div', { role: 'tabpanel', id: `page-${id}`, 'aria-labelledby': `onglet-${id}` }, ...ajouts(groupe), ...racines)
      const onglet = creer('button', { type: 'button', role: 'tab', id: `onglet-${id}`, 'aria-controls': page.id }, siennes[0]!.reglage.titre)
      page.hidden = true
      onglet.addEventListener('click', () => {
        this.choisir(groupe)
        onglet.blur()
      })
      onglets.append(onglet)
      this.liste.append(page)
    }
    return lignes
  }

  private get tousLesOnglets(): readonly Element[] {
    return [...this.racine.querySelectorAll('[role="tab"]')]
  }

  private choisir(groupe: string): void {
    for (const onglet of this.tousLesOnglets) onglet.setAttribute('aria-selected', String(onglet.id === `onglet-${idDe(groupe)}`))
    for (const page of this.liste.children as HTMLCollectionOf<HTMLElement>) page.hidden = page.id !== `page-${idDe(groupe)}`
    this.liste.scrollTop = this.liste.parentElement!.scrollTop = 0
  }

  private construireLigne(reglage: Reglage): Ligne {
    const { fiche, cle } = reglage
    if (fiche.choix) return this.construireChoix(reglage, fiche.choix)
    const id = `reglage-${idDe(cle)}`
    const { min, max, pas } = fiche
    const curseur = creer('input', { type: 'range', id, min: String(min), max: String(max), step: String(pas), 'aria-describedby': `${id}-aide` })
    const valeur = creer('output', { for: id })
    const remettre = creer('button', { type: 'button', class: 'remettre', 'aria-label': `Remettre ${enTexte(fiche, fiche.depart)}`, title: `Remettre ${enTexte(fiche, fiche.depart)}` }, icone(REMETTRE))
    const racine = creer(
      'div',
      { class: 'ligne' },
      creer('label', { for: id }, fiche.nom),
      remettre,
      valeur,
      creer('div', { class: 'rail' }, curseur),
      creer('p', { id: `${id}-aide` }, fiche.aide),
    )
    racine.style.setProperty('--depart', String((fiche.depart - min) / (max - min)))

    const montrer = () => {
      const texte = enTexte(fiche, reglage.valeur)
      curseur.value = String(reglage.valeur)
      curseur.setAttribute('aria-valuetext', texte)
      valeur.textContent = texte
      racine.style.setProperty('--part', String((reglage.valeur - min) / (max - min)))
      racine.classList.toggle('change', estChange(reglage))
    }
    const changer = (nouvelle: number) => {
      reglage.valeur = nouvelle
      this.avant = null
      montrer()
      this.compter()
      this.suites.garder()
    }
    curseur.addEventListener('input', () => changer(curseur.valueAsNumber))
    // Après un réglage à la souris, les flèches et Espace doivent revenir au perso.
    curseur.addEventListener('pointerup', () => curseur.blur())
    remettre.addEventListener('click', () => changer(fiche.depart))
    montrer()
    return { reglage, racine, montrer }
  }

  /** Un réglage à noms : un bouton par choix, à la place du curseur. */
  private construireChoix(reglage: Reglage, noms: readonly string[]): Ligne {
    const { fiche, cle } = reglage
    const id = `reglage-${idDe(cle)}`
    const boutons = noms.map((nom) => creer('button', { type: 'button', role: 'radio' }, nom))
    const titre = creer('span', { id, class: 'nom' }, fiche.nom)
    // L'interrupteur d'un effet ouvre sa section : pas de phrase sous lui.
    const racine = creer(
      'div',
      { class: fiche.aide ? 'ligne' : 'ligne tete' },
      titre,
      creer('div', { class: 'choix', role: 'radiogroup', 'aria-labelledby': id, 'aria-describedby': `${id}-aide` }, ...boutons),
      ...(fiche.aide ? [creer('p', { id: `${id}-aide` }, fiche.aide)] : []),
    )
    const montrer = () => {
      boutons.forEach((bouton, rang) => bouton.setAttribute('aria-checked', String(rang === reglage.valeur)))
      racine.classList.toggle('change', estChange(reglage))
    }
    boutons.forEach((bouton, rang) =>
      bouton.addEventListener('click', () => {
        reglage.valeur = rang
        this.avant = null
        montrer()
        this.compter()
        this.suites.garder()
        bouton.blur()
      }),
    )
    montrer()
    return { reglage, racine, montrer }
  }

  /** Le bilan en bas du panneau, et un point sur chaque groupe où une valeur a changé. */
  private compter(): void {
    const changes = this.lignes.filter(({ reglage }) => estChange(reglage) && reglage.groupe !== TOUJOURS_LA)
    const nombre = changes.length
    this.bilan.textContent = nombre === 0 ? 'Valeurs de départ' : nombre === 1 ? '1 réglage changé' : `${nombre} réglages changés`
    this.boutonCopier.hidden = nombre === 0
    this.boutonRemettre.hidden = nombre === 0 && !this.avant
    this.boutonRemettre.replaceChildren(...(this.avant ? ['Annuler'] : [icone(REMETTRE), 'Tout']))
    this.boutonRemettre.title = this.avant ? 'Reprendre mes réglages' : 'Remettre toutes les valeurs de départ'
    this.copie.hidden = true
    for (const onglet of this.tousLesOnglets) {
      onglet.classList.toggle('change', changes.some(({ reglage }) => onglet.id === `onglet-${idDe(reglage.groupe)}`))
    }
  }

  private remettreOuReprendre(): void {
    const reprises = this.avant
    this.avant = reprises ? null : this.lignes.map(({ reglage }) => reglage.valeur)
    this.lignes.forEach(({ reglage, montrer }, i) => {
      reglage.valeur = reprises?.[i] ?? reglage.fiche.depart
      montrer()
    })
    this.boutonRemettre.blur()
    this.compter()
    this.suites.garder()
  }

  /** Copie les valeurs changées. Si le navigateur refuse, elles s'affichent, prêtes à être copiées. */
  private async copier(): Promise<void> {
    const lignes = this.lignes
      .filter(({ reglage }) => estChange(reglage))
      .map(({ reglage: { titre, fiche, valeur } }) => `${fiche.effet ?? titre}, ${fiche.nom} : ${enTexte(fiche, valeur)} (départ : ${enTexte(fiche, fiche.depart)})`)
    const texte = ['Mes réglages Inkbox', ...lignes].join('\n')
    this.boutonCopier.blur()
    try {
      await navigator.clipboard.writeText(texte)
      this.boutonCopier.textContent = 'Copié'
      setTimeout(() => (this.boutonCopier.textContent = 'Copier'), 1600)
    } catch {
      this.copie.value = texte
      this.copie.hidden = false
      this.copie.focus()
      this.copie.select()
    }
  }
}

/** Un point ne va pas dans le nom d'un élément de la page. */
const idDe = (cle: string): string => cle.replaceAll('.', '-')
