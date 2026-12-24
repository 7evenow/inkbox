import { catapulte, propulsion } from '../pouvoirs/catapulte'
import { dash } from '../pouvoirs/dash'
import { fouet } from '../pouvoirs/fouet'
import { meche } from '../pouvoirs/meche'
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
import { monter } from './monter'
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
  dash,
  propulsion,
  fouet,
  catapulte,
  meche,
  sautDeChat,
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
