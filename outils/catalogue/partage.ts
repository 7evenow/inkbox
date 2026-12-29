/**
 * Les gestes qui servent à plusieurs : les corriger les change pour tous. Tiré de ce que le jeu charge et joue, pas
 * des noms : un même nom chez les deux persos, avec chacun sa version, n'est pas commun.
 */
import { RECEVOIR } from '../../src/affichage/fardeau'
import * as DUEL from '../../src/cinematique/duel/partition'
import * as FINAL from '../../src/cinematique/final/partition'
import * as FUITE from '../../src/cinematique/fuite/partition'
import * as MUE from '../../src/cinematique/mue/partition'
import { GARDES, gestesDe as gestesDEnnemi } from '../../src/ennemis/gestes'
import { DEMARCHES, gestesDe as gestesDePassant, type Manie } from '../../src/pnj/gestes'
import { ranger } from './classement'

export type Usager = 'elle' | 'lui' | 'ennemis' | 'passants' | 'mannequins'
export const USAGERS: Readonly<Record<Usager, string>> = { elle: 'Elle', lui: 'Lui', ennemis: 'Ennemis', passants: 'Passants', mannequins: 'Mannequins' }

/**
 * D'où vient le mouvement : des fichiers que tous chargent (`mouvements.glb`, `rue/gestes.glb`), de ceux des
 * mannequins, ou de ceux des cinématiques. Un geste du fichier d'un perso n'est qu'à lui : rien à demander ici.
 */
export type Source = 'base' | 'mannequin' | 'scene'

/** Les passants : ce que leur table demande, et le chat qu'ils portent. */
const PASSANTS = new Set([...(Object.keys(DEMARCHES) as Manie[]).flatMap(gestesDePassant), 'Porte le chat'])
/** La bande : ce que ses armes demandent, et le sac que le voleur serre contre lui. */
const ENNEMIS = new Set([...(Object.keys(GARDES) as (keyof typeof GARDES)[]).flatMap(gestesDEnnemi), 'Serre un sac'])
/** Ce que les deux persos chargent mais ne jouent jamais : ce que seuls les autres font. */
const PAS_EUX = new Set([...Object.values(RECEVOIR), 'Serre un sac'])

const PARTITIONS = [DUEL, FINAL, FUITE, MUE]
const enScene = (qui: 'lui' | 'elle', nom: string): boolean => PARTITIONS.some((p) => p.JEUX[qui].some((j) => j.anim === nom))

export function quiSenSert(nom: string, source: Source): Usager[] {
  const persos = (['elle', 'lui'] as const).filter((qui) => enScene(qui, nom))
  if (source === 'mannequin') return [...persos, 'ennemis', 'mannequins']
  if (source === 'scene') {
    if (persos.length) return persos
    // Aucune partition ne le nomme : il est à qui son nom le dit, sinon on le donne à l'un comme à l'autre.
    const { perso } = ranger(nom, null)
    return perso === 'commun' ? ['elle', 'lui'] : [perso]
  }
  const qui: Usager[] = PAS_EUX.has(nom) ? [] : ['elle', 'lui']
  if (PASSANTS.has(nom)) qui.push('passants')
  if (ENNEMIS.has(nom)) qui.push('ennemis')
  return qui
}

/** Qui le partage, écrit ; rien s'il ne sert qu'à un. */
export const commun = (usagers: readonly Usager[]): string | undefined => (usagers.length > 1 ? usagers.map((u) => USAGERS[u]).join(', ') : undefined)
