import { accroupi } from './accroupi'
import { appuiMural } from './appui-mural'
import { barre } from './barre'
import { chute } from './chute'
import type { Mouvement } from './contrat'
import { contreLeMur } from './contre-le-mur'
import { course } from './course'
import { courseMurale } from './course-murale'
import { demiTour } from './demi-tour'
import { donner } from './donner'
import { envol } from './envol'
import { franchir } from './franchir'
import { glissade } from './glissade'
import { gouttiere } from './gouttiere'
import { grimpe } from './grimpe'
import { hisser } from './hisser'
import { monter } from './monter'
import { poteau } from './poteau'
import { ramasser } from './ramasser'
import { roulade } from './roulade'
import { saut } from './saut'
import { sautCharge } from './saut-charge'
import { sautDeChat } from './saut-de-chat'
import { secondSaut } from './second-saut'
import { suspendu } from './suspendu'

/**
 * Les mouvements que tous les persos partagent : courir, sauter, glisser, s'agripper. Du plus fort au plus faible :
 * à chaque pas, le premier qui peut commencer prend la main sur ceux d'en dessous.
 */
export const MOUVEMENTS_COMMUNS: readonly Mouvement[] = [
  sautDeChat,
  donner,
  ramasser,
  franchir,
  monter,
  hisser,
  barre,
  poteau,
  gouttiere,
  suspendu,
  secondSaut,
  appuiMural,
  courseMurale,
  grimpe,
  contreLeMur,
  envol,
  sautCharge,
  saut,
  chute,
  roulade,
  glissade,
  accroupi,
  demiTour,
  course,
]

/**
 * La table d'un perso : les mouvements communs, avec les siens glissés à leur place.
 * `avant` : pour le nom d'un mouvement commun, les siens qui passent juste avant lui, du plus fort au plus faible.
 */
export function composer(avant: Readonly<Record<string, readonly Mouvement[]>>): readonly Mouvement[] {
  const inconnu = Object.keys(avant).find((nom) => !MOUVEMENTS_COMMUNS.some((commun) => commun.nom === nom))
  if (inconnu !== undefined) throw new Error(`Aucun mouvement commun ne s'appelle « ${inconnu} »`)
  const table = MOUVEMENTS_COMMUNS.flatMap((commun) => [...(avant[commun.nom] ?? []), commun])
  const double = table.find(({ nom }, rang) => table.findIndex((autre) => autre.nom === nom) !== rang)
  if (double) throw new Error(`Deux mouvements s'appellent « ${double.nom} »`)
  return table
}
