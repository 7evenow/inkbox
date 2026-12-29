import { lireLesMouvements, Moule, mouvementsDeBase } from '../affichage/moule'
import { type Groupes, type Tiroir, valeursDeDepart } from '../reglages'
import type { FicheDePerso } from './contrat'
import { PERSOS, QUI, type Qui } from './tous'

/** Un perso prêt à entrer en jeu : sa fiche, son modèle lu, et ses réglages. */
export interface Pret {
  readonly qui: Qui
  readonly fiche: FicheDePerso
  readonly moule: Moule
  readonly reglages: Tiroir
}

/** Tous les persos, avec leurs réglages. Le modèle de chacun ne se charge qu'à la première demande, puis il est gardé. */
export class Troupe {
  /** Les réglages de chacun, dans son tiroir : ils durent toute la visite, même quand il n'est pas joué. */
  readonly tiroirs = Object.fromEntries(QUI.map((qui) => [qui, tiroirDe(qui, PERSOS[qui])])) as Record<Qui, Tiroir>
  private readonly prets = new Map<Qui, Promise<Pret>>()

  appeler(qui: Qui): Promise<Pret> {
    const deja = this.prets.get(qui)
    if (deja) return deja
    const pret = this.preparer(qui)
    this.prets.set(qui, pret)
    // Le réseau a pu manquer : la prochaine demande réessaie.
    pret.catch(() => this.prets.delete(qui))
    return pret
  }

  private async preparer(qui: Qui): Promise<Pret> {
    const fiche: FicheDePerso = PERSOS[qui]
    const { gestes = [] } = fiche.apparence
    const [moule, enPlus] = await Promise.all([Moule.lire(fiche.apparence, await mouvementsDeBase()), Promise.all(gestes.map((geste) => lireLesMouvements(geste, fiche.apparence.corrections)))])
    return { qui, fiche, moule: enPlus.reduce<Moule>((avec, plus) => avec.avecMouvements(plus), moule), reglages: this.tiroirs[qui] }
  }
}

function tiroirDe(de: string, { reglages: groupes = {} }: { reglages?: Groupes }): Tiroir {
  return { de, groupes, valeurs: valeursDeDepart(groupes) }
}
