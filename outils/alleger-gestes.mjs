// Ne garde d'un modèle que son squelette et ses mouvements : ceux que d'autres corps partagent.
//
//   npm run alleger-gestes -- chemin/vers/modele.glb src/affichage/rue/gestes.glb
import { statSync } from 'node:fs'
import { ecrire, extraire, lire } from './modele.mjs'

const [source, sortie] = process.argv.slice(2)
const contenu = await ecrire(await extraire(await lire(source), { pieces: () => false, animations: () => true }), sortie)
console.log(`${sortie} : ${(statSync(sortie).size / 1e6).toFixed(3)} Mo, ${contenu}`)
