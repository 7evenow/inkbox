import { composer } from '../../../simulation/mouvements/table'
import { attraper } from './combat/attraper'
import { contre } from './combat/contre'
import { coup } from './combat/coup'
import { duo } from './combat/duo'
import { ecrasement } from './combat/ecrasement'
import { encaisser } from './combat/encaisser'
import { esquive } from './combat/esquive'
import { garde } from './combat/garde'
import { lasso } from './combat/lasso'
import { catapulte, propulsion } from './pouvoirs/catapulte'
import { courseDEncre, murDEncre } from './pouvoirs/course-encre'
import { dash } from './pouvoirs/dash'
import { fouet } from './pouvoirs/fouet'
import { fusee } from './pouvoirs/fusee'
import { jambesBrisees } from './pouvoirs/jambes'
import { planer } from './pouvoirs/planer'
import { rail } from './pouvoirs/rail'

/** Ses mouvements : ceux de tout le monde, et les siens, chacun à sa place dans l'ordre des priorités. */
export const MOUVEMENTS = composer({
  'saut de chat': [encaisser, dash, esquive, contre, garde, duo, lasso, ecrasement, attraper, coup, propulsion, fouet, rail, catapulte, jambesBrisees],
  hisser: [murDEncre],
  envol: [fusee],
  chute: [planer],
  'demi-tour': [courseDEncre],
})
