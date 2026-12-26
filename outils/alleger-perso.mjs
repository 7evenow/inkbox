// Prépare le modèle d'un perso pour le jeu.
//
//   npm run alleger-perso -- chemin/vers/son-modele.glb src/persos/<nom>/<nom>.glb
//
// Pour le premier, voir `decouper-premier.mjs` : son modèle porte aussi les mouvements de base et les mannequins.
import { statSync } from 'node:fs'
import { ecrire, lire } from './modele.mjs'

const [source, sortie] = process.argv.slice(2)
if (!source || !sortie) {
  console.error('Donne son modèle, puis où ranger le résultat : npm run alleger-perso -- chemin/vers/son-modele.glb src/persos/<nom>/<nom>.glb')
  process.exit(1)
}
const contenu = await ecrire(await lire(source), sortie)
const taille = (fichier) => (statSync(fichier).size / 1e6).toFixed(2) + ' Mo'
console.log(`${taille(source)} -> ${taille(sortie)} : ${contenu}`)
