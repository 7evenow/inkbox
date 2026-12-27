import type { Effet, Vol } from '../../../../simulation/adversaires/effets'
import { type Coup, coup } from './coups'

/** Un contre ne tue jamais : il l'envoie valser, et l'autre s'en relève. */
const envoie = (plie: boolean, pousse: number, monte: number, vol: Vol): Effet => ({ genre: 'projette', plie, pousse, monte, vol, releve: true })
/** Le moment où elle arrête son coup, le même pour tous : voir `DEVIE` dans `garde_et_contres.py`. Et à quelle distance d'elle il est alors, en mètres. */
const DEVIE = 0.34
const contre = (un: Coup, loin: number, suite: number): Coup => ({ ...un, contre: { a: DEVIE, loin }, suite })

/** Poing contre poing : ça explose entre les deux. La même main se rouvre en pleine figure, et explose encore. */
export const POING_CONTRE_POING: Coup = {
  ...contre(coup('Contre poing', 'main', [0.84, 0.6], [1.32, 1.42], [0.12, 1], envoie(false, 11.5, 4.4, 'culbute')), 1.7, 0.86),
  souffles: [{ a: DEVIE, genre: 'heurt' }, { a: 0.6, genre: 'face' }],
}
/** Elle plonge sous son coup, les deux paumes au sol, et se relève d'un bloc sous lui : il lui passe par-dessus. */
export const D_UN_COUP_D_EPAULE: Coup = {
  ...contre(coup('Contre epaule', 'coude', [0.9, 0.5], [0.45, 1.05], [0.1, 0.95], envoie(true, -4.6, 7.4, 'culbute')), 1.15, 0.86),
  ...{ parDessus: true, souffles: [{ a: DEVIE, genre: 'redresse' }], deux: true },
}
/** Il est dans son dos. Elle laisse passer son coup par-dessus son épaule, et sa paume explose derrière elle : elle n'a même pas regardé. */
export const SANS_REGARDER: Coup = {
  ...contre(coup('Contre aveugle', 'main', [0.84, 0.48], [1.02, 1.4], [0.12, 1], envoie(false, 11.5, 4, 'vrille')), 1.25, 0.86),
  ...{ derriere: true, souffles: [{ a: 0.48, genre: 'dans son dos' }] },
}
/** Elle claque son coup entre ses deux paumes. Tout ce qui est autour d'elle saute. */
export const D_UNE_CLAQUE: Coup = {
  ...contre(coup('Contre claque', 'main', [0.9, 0.52], [1.3, 1.3], [0.12, 1], envoie(true, 8, 5, 'culbute')), 1.45, 0.86),
  ...{ deux: true, rayon: 3.4, souffles: [{ a: DEVIE, genre: 'heurt' }, { a: 0.52, genre: 'claque' }] },
}
/** Dans l'ordre où elle les fait, si rien n'en demande un autre. */
export const TOUS_LES_CONTRES: readonly Coup[] = [POING_CONTRE_POING, D_UNE_CLAQUE, SANS_REGARDER, D_UN_COUP_D_EPAULE]
