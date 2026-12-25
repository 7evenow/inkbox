import { attraper } from '../combat/attraper'
import { contre } from '../combat/contre'
import { coup } from '../combat/coup'
import { duo } from '../combat/duo'
import { ecrasement } from '../combat/ecrasement'
import { encaisser } from '../combat/encaisser'
import { esquive } from '../combat/esquive'
import { garde } from '../combat/garde'
import { lasso } from '../combat/lasso'
import { catapulte, propulsion } from '../pouvoirs/catapulte'
import { courseDEncre, murDEncre } from '../pouvoirs/course-encre'
import { dash } from '../pouvoirs/dash'
import { fouet } from '../pouvoirs/fouet'
import { fusee } from '../pouvoirs/fusee'
import { rail } from '../pouvoirs/rail'
import { accroupi } from './accroupi'
import { appuiMural } from './appui-mural'
import { barre } from './barre'
import { chute } from './chute'
import { contreLeMur } from './contre-le-mur'
import type { Mouvement } from './contrat'
import { course } from './course'
import { courseMurale } from './course-murale'
import { demiTour } from './demi-tour'
import { envol } from './envol'
import { franchir } from './franchir'
import { glissade } from './glissade'
import { gouttiere } from './gouttiere'
import { grimpe } from './grimpe'
import { hisser } from './hisser'
import { jambesBrisees } from './jambes'
import { monter } from './monter'
import { planer } from './planer'
import { poteau } from './poteau'
import { roulade } from './roulade'
import { saut } from './saut'
import { sautCharge } from './saut-charge'
import { sautDeChat } from './saut-de-chat'
import { secondSaut } from './second-saut'
import { suspendu } from './suspendu'

/**
 * La table des priorités, du plus fort au plus faible.
 * À chaque pas, le premier qui peut commencer prend la main sur ceux d'en dessous.
 */
export const MOUVEMENTS: readonly Mouvement[] = [
  encaisser,
  dash,
  esquive,
  contre,
  garde,
  duo,
  lasso,
  ecrasement,
  attraper,
  coup,
  propulsion,
  fouet,
  rail,
  catapulte,
  jambesBrisees,
  sautDeChat,
  franchir,
  monter,
  murDEncre,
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
  fusee,
  envol,
  sautCharge,
  saut,
  planer,
  chute,
  roulade,
  glissade,
  accroupi,
  courseDEncre,
  demiTour,
  course,
]
