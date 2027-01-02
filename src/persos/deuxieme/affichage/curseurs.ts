/**
 * Des curseurs pour la version d'essai : Théo règle la course en jouant et donne les valeurs qui lui plaisent.
 * Jamais sur la version en ligne (github.io). Une fois les valeurs choisies, ce fichier s'enlève.
 */
export const essai = { rebond: 1, torsion: 1, penche: 0, bras: 1 }

const CURSEURS: [keyof typeof essai, string, number, number, number][] = [
  ['rebond', 'Rebond', 0, 2, 0.1],
  ['torsion', 'Torsion des épaules', 0, 2, 0.1],
  ['penche', 'Buste penché (degrés)', -15, 20, 1],
  ['bras', 'Balancement des bras', 0.4, 1.6, 0.1],
]
const CLE = 'inkbox-curseurs'
let pose = false

/** Affiche le panneau, une fois, dès qu'elle court. */
export function montrerCurseurs(): void {
  if (pose || typeof document === 'undefined' || location.hostname.endsWith('github.io')) return
  pose = true
  const depart = { ...essai }
  try {
    Object.assign(essai, JSON.parse(localStorage.getItem(CLE) ?? '{}'))
  } catch {
    // Pas de mémoire dans ce navigateur : les valeurs de départ.
  }
  const panneau = document.createElement('div')
  panneau.style.cssText = 'position:fixed;left:12px;top:38%;z-index:1000;font:13px system-ui,sans-serif;color:#fff;user-select:none'
  // Le jeu ne doit pas reprendre la souris quand on touche au panneau.
  for (const nom of ['pointerdown', 'mousedown', 'click', 'touchstart']) panneau.addEventListener(nom, (e) => e.stopPropagation())
  const bouton = (texte: string) => {
    const b = document.createElement('button')
    b.textContent = texte
    b.style.cssText = 'font:inherit;color:#fff;background:#1d1e26e6;border:1px solid #ffc846;border-radius:6px;padding:6px 10px;cursor:pointer'
    return b
  }
  const titre = bouton('Réglages de la course')
  const boite = document.createElement('div')
  boite.style.cssText = 'display:none;margin-top:6px;background:#1d1e26e6;border-radius:8px;padding:10px;width:230px'
  titre.addEventListener('click', () => {
    boite.style.display = boite.style.display === 'none' ? 'block' : 'none'
    titre.blur()
  })
  const lignes = CURSEURS.map(([cle, nom, min, max, pas]) => {
    const ligne = document.createElement('label')
    ligne.style.cssText = 'display:block;margin-bottom:8px'
    const texte = document.createElement('div')
    const curseur = document.createElement('input')
    Object.assign(curseur, { type: 'range', min: String(min), max: String(max), step: String(pas) })
    curseur.style.width = '100%'
    const ecrire = () => {
      curseur.value = String(essai[cle])
      texte.textContent = `${nom} : ${Math.round(essai[cle] * 10) / 10}`
    }
    curseur.addEventListener('input', () => {
      essai[cle] = Number(curseur.value)
      ecrire()
      try {
        localStorage.setItem(CLE, JSON.stringify(essai))
      } catch {
        // Rien à garder.
      }
    })
    // Sinon les flèches du clavier continuent de bouger le curseur.
    curseur.addEventListener('change', () => curseur.blur())
    ligne.append(texte, curseur)
    boite.append(ligne)
    ecrire()
    return ecrire
  })
  const zero = bouton('Remettre comme au départ')
  zero.addEventListener('click', () => {
    Object.assign(essai, depart)
    for (const ecrire of lignes) ecrire()
    try {
      localStorage.removeItem(CLE)
    } catch {
      // Rien à effacer.
    }
    zero.blur()
  })
  boite.append(zero)
  panneau.append(titre, boite)
  document.body.append(panneau)
}
