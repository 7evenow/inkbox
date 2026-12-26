// Le modèle du premier perso (`sources-perso/combat/perso.glb`) porte trois choses, que le jeu range à part :
// les mouvements de base, que tous les persos partagent ; le corps et les gestes des mannequins ; et tout le reste, qui est à lui.
//
//   npm run decouper-premier [-- chemin/vers/perso.glb]
import { statSync } from 'node:fs'
import { ecrire, extraire, lire } from './modele.mjs'

/** Courir, sauter, s'agripper : tout ce que fait un perso qui n'a aucun pouvoir. */
const DE_BASE = [
  'Repos', 'Attente', 'Marche', 'Course', 'Sprint', 'Frein', 'Saut', 'Saut en course', 'Salto', 'Salto arriere', 'Vrille', 'Chute', 'Glissade', 'Roulade',
  'Franchir', 'Monter', 'Rebond', 'Mur', 'Contre', 'Suspendu', 'Hisser', 'Plongeon', 'Envol', 'Lache', 'Barre', 'Verticale', 'Gouttiere', 'Poteau',
]
const DES_MANNEQUINS = [
  'Garde', 'Sonne', 'Sonne au sol', 'Se releve', 'Revient', 'Attaque', 'Attaque pied', 'Attaque double', 'Bloque', 'Bloque touche', 'Garde cassee',
  'Encaisse', 'Encaisse visage', 'Encaisse ventre', 'Encaisse tour', 'Encaisse dessus', 'Encaisse secousse', 'Encaisse fort', 'Encaisse coupe',
  'Air cambre', 'Air plie', 'Souleve', 'Emporte', 'Ramene', 'Ecrase', 'Roule', 'Vole vrille', 'Vole culbute', 'Fauche', 'Plaque',
  'Martele', 'Traine', 'Pendu', 'Ecartele', 'Serre',
]
/** Il se met en garde et encaisse avec les mêmes gestes qu'eux. Chacun a les siens. */
const AUSSI_A_LUI = ['Garde', 'Encaisse']

/** Un mannequin : son corps sous la capuche, tout en encre, sans autre motif que ses deux yeux. */
const YEUX = 'Yeux_pointe_capuche'

/** Ses mèches, ses ailes et sa crinière : personne d'autre n'a ces os. Ce qu'ils font pendant qu'il court ou qu'il saute est donc à lui aussi. */
const SES_OS = /^(meche|aile|crin_)/

const parmi = (noms) => (nom) => noms.includes(nom)
const FICHIERS = {
  'src/affichage/mouvements.glb': { pieces: () => false, animations: parmi(DE_BASE), os: (os) => !SES_OS.test(os) },
  'src/affichage/mannequin.glb': {
    tenue: ['ombre', 'capuche', 'ailleurs'],
    pieces: (nom, { dessin }) => dessin !== 1 || nom === YEUX,
    animations: parmi(DES_MANNEQUINS),
    matieres: (nom) => (nom === 'Blanc' ? 'Blanc' : 'Noir'),
  },
  'src/persos/premier/premier.glb': {
    pieces: () => true,
    animations: (nom) => AUSSI_A_LUI.includes(nom) || !DES_MANNEQUINS.includes(nom),
    // De ceux que tous partagent, il ne garde que ce qu'y font ses os à lui : le jeu les y ajoute.
    os: (os, animation) => !DE_BASE.includes(animation) || SES_OS.test(os),
  },
}

const racine = new URL('..', import.meta.url).pathname
const modele = await lire(process.argv[2] ?? racine + 'sources-perso/combat/perso.glb')
const animations = modele.getRoot().listAnimations().map((animation) => animation.getName())
for (const nom of [...DE_BASE, ...DES_MANNEQUINS]) if (!animations.includes(nom)) throw new Error(`Animation introuvable : ${nom}`)
for (const [sortie, choix] of Object.entries(FICHIERS)) {
  const contenu = await ecrire(await extraire(modele, choix), racine + sortie)
  console.log(`${sortie} : ${(statSync(racine + sortie).size / 1e6).toFixed(2)} Mo, ${contenu}`)
}
