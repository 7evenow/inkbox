/** Ce que le hub ajoute en haut d'un éditeur : le retour à l'accueil, et « Proposer » quand quelque chose attend. */
import './barre.css'
import { creer } from '../../src/interface/elements'
import { Depot, type Essai } from './depot'
import { chargerLEssai } from './jeu'

/** La même page sert encore dans la discussion avec Claude : là, elle garde sa base et « Envoyer à Claude ». */
// Les tests de l'éditeur le montent comme dans la discussion : ils n'appellent pas GitHub.
export const DANS_LE_HUB = !('claude' in window) && import.meta.env.MODE !== 'test'
export const ACCUEIL = import.meta.env.DEV ? '../hub/' : '../'
export const depot = new Depot()

let proposer: HTMLAnchorElement | null = null

export function montrerLEssai(essai: Essai): void {
  if (!proposer) return
  proposer.hidden = !essai.tete
  proposer.href = essai.demande ?? depot.lienDeDemande()
  proposer.textContent = essai.demande ? 'Voir la demande' : 'Proposer au jeu'
}

export const relireLEssai = async (): Promise<void> => montrerLEssai(await depot.essai())

/**
 * À attendre avant d'ouvrir l'éditeur : pose la branche d'essai sur les données de la page, et prépare la barre. Si GitHub
 * ne répond pas, on le dit et on s'arrête : ouvrir sur la version d'en ligne ferait croire les enregistrements perdus.
 */
export async function brancherLaBarre(envoyer: HTMLButtonElement): Promise<void> {
  if (!DANS_LE_HUB) return
  const haut = envoyer.parentElement!
  haut.prepend(creer('a', { href: ACCUEIL, class: 'retour' }, '← Éditeurs'))
  proposer = creer('a', { class: 'proposer', target: '_blank', rel: 'noopener' })
  proposer.hidden = true
  envoyer.after(proposer)
  envoyer.textContent = 'Enregistrer'
  envoyer.title = 'Sur la branche d’essai : le jeu en ligne ne change pas'
  try {
    montrerLEssai(await chargerLEssai(depot))
  } catch (erreur) {
    const dit = erreur instanceof Error ? erreur.message : 'GitHub ne répond pas.'
    document.body.prepend(creer('p', { class: 'panne', role: 'alert' }, `${dit} L’éditeur reste fermé pour ne rien mélanger : recharge la page. `, creer('a', { href: ACCUEIL }, 'Accueil')))
    throw erreur
  }
}
