/** L'accueil des éditeurs : choisir un éditeur, se connecter à GitHub, voir ce qui attend. */
import './hub.css'
import { creer, trouver } from '../../src/interface/elements'
import { enAttente, type EnAttente, retirer } from '../depot/attente'
import { cle, Depot } from '../depot/depot'

/** Ajouter un éditeur : une ligne ici, et sa construction dans `construire.mjs`. */
const EDITEURS = [
  { dossier: 'cinematiques', source: 'editeur', nom: 'Cinématiques', quoi: 'Les scènes : répliques, gestes, caméra, poses et regards.' },
  { dossier: 'animations', source: 'animations', nom: 'Animations', quoi: 'Les mouvements de base : la correction vaut partout où ils sont joués.' },
]

const depot = new Depot()
const $ = <T extends HTMLElement = HTMLElement>(id: string) => trouver<T>(`#${id}`)
const dire = (erreur: unknown) => ($('refus').textContent = erreur instanceof Error ? erreur.message : 'Quelque chose n’a pas marché.')

$('editeurs').append(
  ...EDITEURS.map((e) =>
    creer('li', {}, creer('a', { href: import.meta.env.DEV ? `../${e.source}/` : `./${e.dossier}/` }, creer('b', {}, e.nom), creer('span', {}, e.quoi))),
  ),
  creer('li', { class: 'avenir' }, 'Les prochains éditeurs viendront ici.'),
)

const essayer = import.meta.env.DEV ? null : '../essai/'
if (essayer) $('jouer').setAttribute('href', essayer)
else $('jouer').hidden = true
$('creer').setAttribute(
  'href',
  `https://github.com/settings/personal-access-tokens/new?name=${encodeURIComponent('Éditeurs Inkbox')}&description=${encodeURIComponent('Enregistrer depuis les éditeurs du jeu')}&expires_in=90&contents=write`,
)

function montrerLaConnexion(): void {
  $('branche').hidden = !depot.connecte
  $('cle').hidden = depot.connecte
}

/** Une ligne, avec de quoi la retirer : un premier clic demande, le second retire. */
function ligne(e: EnAttente): HTMLLIElement {
  const li = creer('li', {}, creer('span', {}, e.nom))
  if (!depot.connecte) return li
  const bouton = creer('button', { type: 'button', 'aria-label': `Retirer ${e.nom}` }, 'Retirer')
  let sur = false
  bouton.addEventListener('click', async () => {
    if (!sur) {
      sur = true
      bouton.textContent = 'Retirer pour de bon ?'
      setTimeout(() => ([sur, bouton.textContent] = [false, 'Retirer']), 4000)
      return
    }
    bouton.disabled = true
    $('refus').textContent = ''
    try {
      await retirer(depot, e)
    } catch (erreur) {
      dire(erreur)
    }
    await attente()
  })
  li.append(bouton)
  return li
}

async function montrerCeQuiAttend(): Promise<void> {
  const essai = await depot.essai()
  const lignes = await enAttente(depot, essai)
  $('actions').hidden = $('delai').hidden = !lignes.length
  $('etat').textContent = lignes.length ? 'Sur la branche d’essai, pas encore dans le jeu :' : 'Rien : le jeu en ligne a tout ce que tu as enregistré.'
  $('enregistrements').replaceChildren(...lignes.map(ligne))
  const proposer = $<HTMLAnchorElement>('proposer')
  proposer.href = essai.demande ?? depot.lienDeDemande()
  proposer.textContent = essai.demande ? 'Voir la demande sur GitHub' : 'Proposer au jeu'
}

const attente = () =>
  montrerCeQuiAttend().catch((erreur: unknown) => {
    $('etat').textContent = 'Impossible de lire la branche d’essai.'
    dire(erreur)
    montrerLaConnexion()
  })

$('cle').addEventListener('submit', async (e) => {
  e.preventDefault()
  const champ = $<HTMLInputElement>('valeur')
  const valeur = champ.value.trim()
  $('refus').textContent = ''
  // Une clé « classique » ouvre tous ses dépôts : on n'en veut pas ici.
  if (!valeur.startsWith('github_pat_')) return void dire(new Error('Ce n’est pas la bonne sorte de clé : il en faut une « fine-grained », qui commence par github_pat_.'))
  try {
    await new Depot(() => valeur).verifier()
    cle.garder(valeur)
    champ.value = ''
    montrerLaConnexion()
    await attente()
  } catch (erreur) {
    dire(erreur)
  }
})
$('oublier').addEventListener('click', () => {
  cle.oublier()
  $('refus').textContent = 'Clé oubliée ici. Pour l’annuler pour de bon, supprime-la aussi sur GitHub.'
  montrerLaConnexion()
  void attente()
})
// Revenu d'un éditeur ou de GitHub : on relit.
addEventListener('pageshow', () => void attente())
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void attente()
})
montrerLaConnexion()
