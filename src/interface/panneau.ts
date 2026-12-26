import { enTexte, estChange, FICHES, lister, type Reglage, type Reglages } from '../reglages'
import { creer, icone, trouver } from './elements'
import { garder } from './memoire'

const REMETTRE = 'M5 12a7 7 0 1 0 2.4-5.3M5 4v4h4'
/** Le temps du jeu reste sous la main, quel que soit le groupe affiché. */
const TOUJOURS_LA = 'temps'

/** Un choix oui ou non, dans un groupe du panneau. */
export interface Interrupteur {
  groupe: Reglage['groupe']
  nom: string
  touche?: string
  lire: () => boolean
  changer: (oui: boolean) => void
}

interface Ligne {
  reglage: Reglage
  racine: HTMLElement
  curseur: HTMLInputElement
  montrer: () => void
}

/** Le panneau de réglages. Il se construit à partir des fiches, et chaque curseur agit pendant qu'on joue. */
export class Panneau {
  readonly racine = trouver('#panneau')
  private readonly onglets = trouver('[role="tablist"]', this.racine)
  private readonly liste = trouver('.liste', this.racine)
  private readonly bilan = trouver('.bilan', this.racine)
  private readonly boutonCopier = trouver<HTMLButtonElement>('#copier')
  private readonly boutonRemettre = trouver<HTMLButtonElement>('#remettre')
  private readonly copie = trouver<HTMLTextAreaElement>('#copie')
  private readonly lignes: Ligne[]
  private readonly interrupteurs: { racine: HTMLElement; montrer: () => void }[]
  /** Les valeurs d'avant « Tout remettre », pour pouvoir revenir en arrière. */
  private avant: number[] | null = null

  constructor(
    reglages: Reglages,
    interrupteurs: readonly Interrupteur[],
    private readonly quandChange: (ouvert: boolean) => void,
  ) {
    this.lignes = lister({ de: '', groupes: FICHES, valeurs: reglages }).map((reglage) => this.construireLigne(reglage, () => garder(reglages)))
    this.interrupteurs = interrupteurs.map(construireInterrupteur)

    for (const groupe of Object.keys(FICHES) as (keyof typeof FICHES)[]) {
      const lignes = this.lignes.filter(({ reglage }) => reglage.groupe === groupe).map(({ racine }) => racine)
      if (groupe === TOUJOURS_LA) {
        trouver('.temps', this.racine).append(...lignes)
        continue
      }
      const choix = this.interrupteurs.filter((_, i) => interrupteurs[i]!.groupe === groupe).map(({ racine }) => racine)
      const page = creer('div', { role: 'tabpanel', id: `page-${groupe}`, 'aria-labelledby': `onglet-${groupe}` }, ...choix, ...lignes)
      const onglet = creer('button', { type: 'button', role: 'tab', id: `onglet-${groupe}`, 'aria-controls': page.id }, FICHES[groupe].titre)
      onglet.addEventListener('click', () => {
        this.choisir(groupe)
        onglet.blur()
      })
      this.onglets.append(onglet)
      this.liste.append(page)
    }
    this.choisir('course')
    this.compter()

    trouver('.fermer', this.racine).addEventListener('click', () => this.fermer())
    this.boutonRemettre.addEventListener('click', () => this.remettreOuReprendre(reglages))
    this.boutonCopier.addEventListener('click', () => void this.copier())
  }

  get ouvert(): boolean {
    return !this.racine.inert
  }

  ouvrir(): void {
    if (this.ouvert) return
    this.racine.inert = false
    this.quandChange(true)
  }

  fermer(): void {
    if (!this.ouvert) return
    this.racine.inert = true
    this.copie.hidden = true
    this.quandChange(false)
  }

  basculer(): void {
    if (this.ouvert) this.fermer()
    else this.ouvrir()
  }

  /** À appeler quand une valeur a changé sans passer par le panneau. */
  relire(): void {
    for (const { montrer } of [...this.lignes, ...this.interrupteurs]) montrer()
  }

  private choisir(groupe: string): void {
    for (const onglet of this.onglets.children) onglet.setAttribute('aria-selected', String(onglet.id === `onglet-${groupe}`))
    for (const page of this.liste.children as HTMLCollectionOf<HTMLElement>) page.hidden = page.id !== `page-${groupe}`
    this.liste.scrollTop = this.liste.parentElement!.scrollTop = 0
  }

  private construireLigne(reglage: Reglage, enregistrer: () => void): Ligne {
    const { fiche, cle } = reglage
    const id = `reglage-${cle.replace('.', '-')}`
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
      enregistrer()
    }
    curseur.addEventListener('input', () => changer(curseur.valueAsNumber))
    // Après un réglage à la souris, les flèches et Espace doivent revenir au perso.
    curseur.addEventListener('pointerup', () => curseur.blur())
    remettre.addEventListener('click', () => changer(fiche.depart))
    montrer()
    return { reglage, racine, curseur, montrer }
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
    for (const onglet of this.onglets.children) {
      onglet.classList.toggle('change', changes.some(({ reglage }) => onglet.id === `onglet-${reglage.groupe}`))
    }
  }

  private remettreOuReprendre(reglages: Reglages): void {
    const reprises = this.avant
    this.avant = reprises ? null : this.lignes.map(({ reglage }) => reglage.valeur)
    this.lignes.forEach(({ reglage, montrer }, i) => {
      reglage.valeur = reprises?.[i] ?? reglage.fiche.depart
      montrer()
    })
    this.boutonRemettre.blur()
    this.compter()
    garder(reglages)
  }

  /** Copie les valeurs changées. Si le navigateur refuse, elles s'affichent, prêtes à être copiées. */
  private async copier(): Promise<void> {
    const lignes = this.lignes
      .filter(({ reglage }) => estChange(reglage))
      .map(({ reglage: { titre, fiche, valeur } }) => `${titre}, ${fiche.nom} : ${enTexte(fiche, valeur)} (départ : ${enTexte(fiche, fiche.depart)})`)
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

function construireInterrupteur({ nom, touche, lire, changer }: Interrupteur): { racine: HTMLElement; montrer: () => void } {
  const bouton = creer('button', { type: 'button', role: 'switch', class: 'interrupteur' }, creer('span', {}, nom), creer('i', { 'aria-hidden': 'true' }))
  if (touche) bouton.children[0]!.append(' ', creer('kbd', {}, touche))
  const montrer = () => bouton.setAttribute('aria-checked', String(lire()))
  bouton.addEventListener('click', () => {
    changer(!lire())
    montrer()
    bouton.blur()
  })
  montrer()
  return { racine: bouton, montrer }
}
