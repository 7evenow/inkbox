import { borner } from '../../commun/maths'
import type { Jeu } from '../jeu'
import { CISEAUX, CLAQUE, HACHURE, MITRAILLE, REVERS_DE_LAME, TAILLE, VRILLE } from './coups-formes'
import { type Coup, GENOU, RAFALE, REVERS, ROUE, TALON } from './coups'
import { FINALS } from './finals'
import type { Forme } from './formes'
import type { Mannequin } from './mannequin'

/** Ce que rapporte chaque chose, en coups rapides. Contrer rapporte peu : attendre les coups remplit la barre bien moins vite qu'aller les donner. */
export const RAPPORTE = { coup: 1, encore: 0.25, contre: 1, parfaite: 2, acheve: 2 } as const
/** Il ne va pas chercher sa victime plus loin que ça, ni plus haut ou plus bas. En mètres. */
const [PORTEE, HAUTEUR] = [7, 1]
/** Il peut lâcher ces mouvements-là pour en faire un. */
const LACHE: readonly string[] = ['coup', 'lasso', 'esquive', 'contre', 'encaisser']

const [VOLTIGE, DRAGON, HELICES] = FINALS.normale as readonly [Coup, Coup, Coup]
const [EMBROCHE, LUNE, IAI] = FINALS.lame as readonly [Coup, Coup, Coup]
const [ETAU, FOREUSE, COROLLE] = FINALS.tentacules as readonly [Coup, Coup, Coup]

/** Les mini-scènes, trois avec chaque arme : une suite de coups que rien n'arrête, et le dernier l'achève. Leur caméra est dans `affichage/scenes.ts`. */
export const SCENES: Readonly<Record<Forme, readonly (readonly Coup[])[]>> = {
  normale: [
    [RAFALE, GENOU, DRAGON],
    [REVERS, TALON, VOLTIGE],
    [GENOU, ROUE, HELICES],
  ],
  lame: [
    [HACHURE, EMBROCHE],
    [TAILLE, REVERS_DE_LAME, LUNE],
    [VRILLE, IAI],
  ],
  tentacules: [
    [MITRAILLE, ETAU],
    [CLAQUE, FOREUSE],
    [CISEAUX, COROLLE],
  ],
}

/** Celle qui se joue : sa victime, la ligne entre eux au départ, et où elle en est. */
export interface Scene {
  temps: readonly Coup[]
  rang: number
  lui: Mannequin
}

/** Sa barre de finisher, et la scène qui la vide. */
export class Finisher {
  /** De 0 à 1. */
  barre = 0
  scene: Scene | null = null
  /** Ce avec quoi il a touché en dernier : il finira avec. Presser triangle sort déjà son arme, donc ce qu'il a en main ne dit rien. */
  private avec: Forme = 'normale'
  /** Avec chaque arme, laquelle vient ensuite. */
  private tour: Record<Forme, number> = { normale: 0, lame: 0, tentacules: 0 }

  get pret(): boolean {
    return this.barre >= 1
  }

  revenir(): void {
    this.barre = 0
    this.scene = null
    this.avec = 'normale'
    this.tour = { normale: 0, lame: 0, tentacules: 0 }
  }

  /** Il se bat bien : la barre monte. Pas pendant une scène, qui se paierait elle-même. */
  gagner(jeu: Jeu, quoi: keyof typeof RAPPORTE): void {
    const { finisher } = jeu.reglages.combat
    if (quoi === 'coup' && !this.scene) this.avec = jeu.combat.style
    if (this.scene || this.pret || finisher === 0) return
    this.barre = borner(this.barre + RAPPORTE[quoi] / finisher, 0, 1)
    // Des quarts de coups : la somme peut finir juste sous 1.
    if (this.barre > 1 - 1e-6) {
      this.barre = 1
      jeu.signaler({ nom: 'finisher prêt' })
    }
  }

  /** Il en fait un, s'il le peut : la barre pleine, les pieds au sol, et quelqu'un à portée. Vrai si la scène commence. */
  commencer(jeu: Jeu): boolean {
    const { combat, corps, terrain } = jeu
    if (this.scene || !corps.auSol || jeu.liquide || !corps.peutSeRelever(terrain) || (jeu.tient && !LACHE.includes(jeu.mouvement))) return false
    const lui = this.pret ? this.victime(jeu) : null
    if (!lui) {
      jeu.signaler({ nom: 'finisher refusé' })
      return false
    }
    const forme = this.avec === 'normale' ? 'normale' : combat.formes.arme
    const scenes = SCENES[forme]
    const laquelle = this.tour[forme]++ % scenes.length
    this.barre = 0
    this.scene = { temps: scenes[laquelle]!, rang: 0, lui }
    combat.attaque = forme === 'normale' ? 'rapide' : 'arme'
    combat.menace.renoncer()
    lui.offrir()
    combat.riposte = { coup: this.scene.temps[0]!, lui }
    const [ex, ez] = [lui.x - corps.x, lui.z - corps.z]
    const loin = Math.hypot(ex, ez) || 1
    jeu.signaler({ nom: 'finisher', forme, laquelle, dx: ex / loin, dz: ez / loin })
    return true
  }

  /** Ce coup-là est fini. Vrai si un autre suit : il est déjà choisi. Faux quand la scène est finie. */
  suite({ combat }: Jeu): boolean {
    const { scene } = this
    if (!scene) return false
    const coup = scene.temps[++scene.rang]
    if (coup && combat.frappe.cible === scene.lui && scene.lui.debout) {
      scene.lui.offrir()
      combat.riposte = { coup, lui: scene.lui }
      return true
    }
    return false
  }

  finir(jeu: Jeu): void {
    if (!this.scene) return
    this.scene = null
    jeu.signaler({ nom: 'finisher fini' })
  }

  /** Celui qu'il frappait, ou le plus proche là où il pousse. Un contre vient de le coucher : il compte aussi, s'il n'y a personne debout. */
  private victime(jeu: Jeu): Mannequin | null {
    const { combat, corps } = jeu
    const aPortee = (lui: Mannequin): boolean => Math.abs(lui.y - corps.y) < HAUTEUR && Math.hypot(lui.x - corps.x, lui.z - corps.z) < PORTEE
    const vise = combat.viser(jeu, PORTEE)
    if (vise?.surSesPieds && aPortee(vise)) return vise
    return combat.mannequins.find((lui) => lui.auTapis && aPortee(lui)) ?? null
  }
}
