/**
 * Ce qu'on a changé : les corrections en cours, de quoi annuler, et où elles se gardent. Dans la page publiée, une par
 * animation dans sa base, là où Claude les lit ; partout, une copie reste dans ce navigateur.
 */
import type { Correction } from '../../src/affichage/corrections'
import { FICHIERS, type Groupe } from './catalogue'
import { vide } from './modele'

interface Base {
  doc(chemin: string): { set(donnees: Record<string, unknown>): Promise<void> }
  collection(chemin: string): { get(): Promise<{ docs: readonly { data(): Record<string, unknown> | undefined }[] }> }
}
interface Commentaires {
  anchorFor(element: Element): Promise<unknown>
  sendToClaude(quoi: { anchor: unknown; text: string }): Promise<unknown>
  canSendToClaude(): Promise<string>
}
const claude = (window as unknown as { claude?: { use(nom: string): Promise<unknown> } }).claude
const obtenir = async <T>(nom: string): Promise<T | null> => ((await claude?.use(nom).catch(() => null)) as T | null) ?? null

export interface Brouillon {
  groupe: Groupe
  anim: string
  /** La correction entière de l'animation, en JSON : elle remplace celle du jeu. */
  correction: string
  /** Celle que le jeu avait quand on a commencé : si le jeu a changé depuis, c'est lui qui a raison. */
  depuis: string
  quand: string
}

export type Garde = 'du jeu' | 'dans ce navigateur' | 'en cours' | 'gardé'

const TIROIR = 'inkbox-animations'
const cle = (groupe: Groupe, anim: string): string => `${groupe}/${anim}`
const fiche = (groupe: Groupe, anim: string): string => `animations/${groupe}-${anim.replace(/[^A-Za-z0-9]+/g, '_')}`
const duJeu = (groupe: Groupe, anim: string): string => JSON.stringify(FICHIERS[groupe].corrections[anim] ?? {})

export class Carnet {
  private readonly brouillons = new Map<string, Brouillon>()
  /** Les corrections dépliées, celles qu'on modifie. */
  private readonly ouvertes = new Map<string, Correction>()
  private readonly passe: { groupe: Groupe; anim: string; correction: string }[] = []
  private readonly futur: typeof this.passe = []
  private avant: (typeof this.passe)[number] | null = null
  private base: Base | null = null
  private commentaires: Commentaires | null = null
  private readonly attentes = new Map<string, number>()
  private ecritures: Promise<void> = Promise.resolve()
  garde: Garde = 'du jeu'
  change: () => void = () => {}

  ouvrir(): void {
    try {
      for (const b of JSON.parse(localStorage.getItem(TIROIR) ?? '[]') as Brouillon[]) this.reprendre(b)
    } catch {
      // Ce navigateur ne garde rien.
    }
    if (this.brouillons.size) this.garde = 'dans ce navigateur'
    // La base répond quand elle répond : la page n'attend pas pour s'ouvrir.
    void Promise.all([obtenir<Base>('db'), obtenir<Commentaires>('comments')]).then(async ([base, commentaires]) => {
      this.base = base
      this.commentaires = commentaires
      if (!base) return
      const { docs } = await base.collection('animations').get()
      for (const doc of docs) {
        const b = doc.data() as unknown as Brouillon | undefined
        const ici = b && this.brouillons.get(cle(b.groupe, b.anim))
        if (b && this.passe.length === 0 && (!ici || b.quand > ici.quand)) this.reprendre(b)
      }
      this.garde = this.brouillons.size ? 'gardé' : 'du jeu'
      this.change()
    }).catch((erreur: unknown) => console.warn(erreur))
  }

  /** Un brouillon déjà passé dans le jeu, ou parti d'une version que le jeu n'a plus, est laissé de côté. */
  private reprendre(b: Brouillon): void {
    if (!FICHIERS[b.groupe] || b.depuis !== duJeu(b.groupe, b.anim) || b.correction === b.depuis) return
    this.brouillons.set(cle(b.groupe, b.anim), b)
    this.ouvertes.delete(cle(b.groupe, b.anim))
  }

  /** La correction de cette animation, telle qu'on la voit. On ne la change qu'entre `retenir` et `finir`. */
  correction(groupe: Groupe, anim: string): Correction {
    const k = cle(groupe, anim)
    let c = this.ouvertes.get(k)
    if (!c) this.ouvertes.set(k, (c = JSON.parse(this.brouillons.get(k)?.correction ?? duJeu(groupe, anim)) as Correction))
    return c
  }

  modifiee(groupe: Groupe, anim: string): boolean {
    return this.brouillons.has(cle(groupe, anim))
  }

  get modifiees(): readonly Brouillon[] {
    return [...this.brouillons.values()]
  }

  /** À appeler avant de toucher à une correction. Plusieurs appels de suite ne font qu'un seul « annuler ». */
  retenir(groupe: Groupe, anim: string): void {
    this.avant ??= { groupe, anim, correction: JSON.stringify(this.correction(groupe, anim)) }
  }

  finir(): void {
    const { avant } = this
    this.avant = null
    if (!avant || avant.correction === JSON.stringify(this.correction(avant.groupe, avant.anim))) return
    this.passe.push(avant)
    if (this.passe.length > 300) this.passe.shift()
    this.futur.length = 0
    this.garder(avant.groupe, avant.anim)
  }

  modifier(groupe: Groupe, anim: string, faire: (c: Correction) => void): void {
    this.retenir(groupe, anim)
    faire(this.correction(groupe, anim))
    this.finir()
  }

  get peutAnnuler(): boolean {
    return this.passe.length > 0
  }

  get peutRefaire(): boolean {
    return this.futur.length > 0
  }

  /** Rend l'animation qui vient de changer. */
  annuler(): { groupe: Groupe; anim: string } | null {
    return this.voyager(this.passe, this.futur)
  }

  refaire(): { groupe: Groupe; anim: string } | null {
    return this.voyager(this.futur, this.passe)
  }

  private voyager(de: typeof this.passe, vers: typeof this.passe): { groupe: Groupe; anim: string } | null {
    this.finir()
    const etat = de.pop()
    if (!etat) return null
    const { groupe, anim } = etat
    vers.push({ groupe, anim, correction: JSON.stringify(this.correction(groupe, anim)) })
    this.ouvertes.set(cle(groupe, anim), JSON.parse(etat.correction) as Correction)
    this.garder(groupe, anim)
    return { groupe, anim }
  }

  private garder(groupe: Groupe, anim: string): void {
    const k = cle(groupe, anim)
    const c = this.correction(groupe, anim)
    const brouillon: Brouillon = { groupe, anim, correction: JSON.stringify(vide(c) ? {} : c), depuis: duJeu(groupe, anim), quand: new Date().toISOString() }
    if (brouillon.correction === brouillon.depuis) this.brouillons.delete(k)
    else this.brouillons.set(k, brouillon)
    try {
      localStorage.setItem(TIROIR, JSON.stringify([...this.brouillons.values()]))
    } catch {
      // Tant pis.
    }
    this.garde = 'dans ce navigateur'
    clearTimeout(this.attentes.get(k))
    this.attentes.set(k, window.setTimeout(() => void this.deposer(brouillon), 900))
    this.change()
  }

  private deposer(brouillon: Brouillon): Promise<void> {
    const { base } = this
    if (!base) return Promise.resolve()
    this.garde = 'en cours'
    this.change()
    this.ecritures = this.ecritures
      .then(() => base.doc(fiche(brouillon.groupe, brouillon.anim)).set({ ...brouillon }))
      .then(() => {
        this.garde = 'gardé'
      })
      .catch((erreur: unknown) => {
        console.warn(erreur)
        this.garde = 'dans ce navigateur'
      })
      .then(() => this.change())
    return this.ecritures
  }

  /** Envoie à Claude, dans la discussion qui a publié la page. Faux s'il n'y est pas. */
  async envoyer(mot: string, bouton: Element): Promise<boolean> {
    for (const b of this.modifiees) {
      clearTimeout(this.attentes.get(cle(b.groupe, b.anim)))
      await this.deposer(b)
    }
    const { commentaires } = this
    if (this.garde !== 'gardé' || !commentaires || (await commentaires.canSendToClaude().catch(() => 'off')) !== 'available') return false
    const liste = this.modifiees.map((b) => `- ${b.anim} (${b.groupe})`).join('\n')
    const texte = `Éditeur d'animations Inkbox : mes corrections sont prêtes (base de la page, collection animations).\n${liste}${mot ? `\n\n${mot}` : ''}`
    await commentaires.sendToClaude({ anchor: await commentaires.anchorFor(bouton), text: texte.slice(0, 1800) })
    return true
  }
}
