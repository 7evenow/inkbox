import type { Camera } from './affichage/camera'
import type { Loge } from './affichage/loge'
import type { Mannequins } from './affichage/mannequins'
import { deBase, Presence } from './affichage/presence'
import type { Rendu } from './affichage/rendu'
import { reunir, type Touche } from './commandes/touches'
import type { Hud } from './interface/hud'
import type { Pret } from './persos/troupe'
import type { Jeu } from './simulation/jeu'
import { Pouvoirs } from './simulation/pouvoirs'
import type { Son } from './son/son'

/** Ce que la partie garde d'un perso à l'autre, et prête à celui qui est en jeu. */
export interface Monde {
  readonly jeu: Jeu
  readonly camera: Camera
  readonly mannequins: Mannequins
  readonly son: Son
  readonly rendu: Rendu
  /** Là où va son HUD, dans la page. */
  readonly page: HTMLElement
}

/**
 * Le perso en jeu. Tout ce qu'il a vient de sa fiche, et d'elle seule.
 * Changer de perso, c'est fermer cette incarnation et en ouvrir une autre : rien ne passe de l'une à l'autre.
 */
export class Incarnation {
  readonly touches: readonly Touche[]
  readonly presence: Presence
  readonly hud: Hud | null
  /** Tout ce qu'il écrit dans la page est ici. Le style d'un perso commence toujours par ce nom de classe. */
  readonly racine = document.createElement('div')
  private readonly loge: Loge

  constructor(
    readonly pret: Pret,
    { jeu, camera, mannequins, son, rendu, page }: Monde,
  ) {
    const { qui, fiche, moule, reglages } = pret
    this.touches = reunir(fiche.touches)
    jeu.incarner(fiche.pouvoirs?.(reglages.valeurs) ?? new Pouvoirs())
    mannequins.effacer()
    camera.oublier()

    this.loge = rendu.ouvrir()
    const outils = { jeu, moule, loge: this.loge, camera, mannequins, son }
    this.presence = fiche.presence?.(outils) ?? new Presence(outils, deBase(outils))
    this.presence.entrer()

    this.racine.className = `perso-${qui}`
    page.append(this.racine)
    this.hud = fiche.hud?.(this.presence, this.racine) ?? null
  }

  fermer(): void {
    this.presence.fermer()
    this.loge.fermer()
    this.racine.remove()
  }
}
