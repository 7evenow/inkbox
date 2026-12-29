/** Dans le hub : « Enregistrer » écrit la scène ouverte dans les fichiers du jeu, sur la branche d'essai. */
import type { Film } from '../../src/cinematique/film/format'
import { type Depot, enJson, Refus } from '../depot/depot'
import { CIBLES, remplacer } from '../depot/jeu'
import type { Carnet } from './carnet'
import { prisesDuCode } from './prises'
import type { FicheDeScene } from './scenes'

/** Ce qu'une scène écrit : la balade est un film entier ; une scène du toit ne garde que ce qu'on y a retouché. */
export function donnees(fiche: Pick<FicheDeScene, 'partition'>, film: Film): object {
  return fiche.partition ? { retouches: film.retouches, lissages: film.lissages ?? [], raccords: film.raccords ?? [], lignes: film.lignes ?? {}, ...camerasRetouchees(fiche.partition, film) } : film
}

/** Les caméras ne s'écrivent que si elles ne sont plus celles de la scène. */
function camerasRetouchees(P: NonNullable<FicheDeScene['partition']>, film: Film): object {
  return film.prises?.length && JSON.stringify(film.prises) !== JSON.stringify(prisesDuCode(P)) ? { prises: film.prises } : {}
}

export const cheminDe = (fiche: Pick<FicheDeScene, 'id' | 'partition'>): string => (fiche.partition ? `src/cinematique/${fiche.id}/retouches.json` : 'src/cinematique/balade.json')

export async function enregistrerLaScene(depot: Depot, carnet: Carnet, fiche: FicheDeScene): Promise<string> {
  const chemin = cheminDe(fiche)
  const film = JSON.parse(JSON.stringify(carnet.film)) as Film
  const neuves = donnees(fiche, film)
  const connues = JSON.stringify(donnees(fiche, carnet.original))
  const parti = await depot.enregistrer(
    {
      [chemin]: (actuel) => {
        const la = JSON.stringify(JSON.parse(actuel))
        if (la === JSON.stringify(neuves)) return actuel
        // Quelqu'un d'autre a changé cette scène depuis qu'on l'a ouverte : l'écrire effacerait son travail.
        if (la !== JSON.stringify(JSON.parse(JSON.stringify(CIBLES[chemin]))) && la !== connues) throw new Refus('Cette scène a changé depuis que tu l’as ouverte : recharge la page, ton brouillon reste là.')
        return `${enJson(neuves)}\n`
      },
    },
    `Éditeur : ${fiche.titre}\n\n${carnet.resume()}`,
  )
  remplacer(CIBLES[chemin]!, neuves)
  carnet.adopter(film)
  return parti ? 'Enregistré sur la branche d’essai.' : 'C’était déjà enregistré.'
}
