// Prépare le perso pour le jeu : même modèle, même allure, fichier bien plus petit.
//
//   npm run alleger-perso -- chemin/vers/perso.glb [chemin/vers/le/resultat.glb]
//
// Sans deuxième chemin, le résultat remplace src/affichage/perso.glb.
import { statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Logger, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, prune, quantize, reorder } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'

const source = process.argv[2]
if (!source) {
  console.error('Donne le chemin du perso : npm run alleger-perso -- chemin/vers/perso.glb')
  process.exit(1)
}
const sortie = process.argv[3] ?? join(dirname(fileURLToPath(import.meta.url)), '../src/affichage/perso.glb')

/** Écart en dessous duquel une valeur d'animation est jugée égale à la pose de repos. */
const ECART_REPOS = 1e-3

/** Un os qui ne quitte pas sa pose de repos n'a pas besoin d'être animé : la pose suffit. */
function retirerPistesImmobiles(doc) {
  for (const animation of doc.getRoot().listAnimations()) {
    for (const canal of animation.listChannels()) {
      if (!estAuRepos(canal)) continue
      canal.getSampler()?.dispose()
      canal.dispose()
    }
  }
}

function estAuRepos(canal) {
  const os = canal.getTargetNode()
  const chemin = canal.getTargetPath()
  const repos = { translation: os.getTranslation(), rotation: os.getRotation(), scale: os.getScale() }[chemin]
  const valeurs = canal.getSampler().getOutput()
  for (let i = 0; i < valeurs.getCount(); i++) {
    const cle = valeurs.getElement(i, [])
    const ecart = (signe) => Math.max(...cle.map((v, k) => Math.abs(v - signe * repos[k])))
    // Deux quaternions opposés décrivent la même rotation.
    if (Math.min(ecart(1), chemin === 'rotation' ? ecart(-1) : Infinity) > ECART_REPOS) return false
  }
  return true
}

/** Compression lue directement par three.js (décodeur Meshopt). */
function comprimer(doc) {
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
}

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready])
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })

const doc = await io.read(source)
doc.setLogger(new Logger(Logger.Verbosity.WARN))
await doc.transform(
  retirerPistesImmobiles,
  reorder({ encoder: MeshoptEncoder, target: 'size' }),
  // Une seule échelle pour toutes les pièces : elles gardent le même squelette.
  quantize({
    pattern: /^(POSITION|TEXCOORD|JOINTS|WEIGHTS|COLOR)(_\d+)?$/,
    quantizationVolume: 'scene',
    quantizePosition: 14,
  }),
  dedup(),
  prune({ keepExtras: true, keepAttributes: true }),
  comprimer,
)
await io.write(sortie, doc)

const racine = doc.getRoot()
const triangles = racine
  .listMeshes()
  .flatMap((maillage) => maillage.listPrimitives())
  .reduce((total, p) => total + p.getIndices().getCount() / 3, 0)
const taille = (fichier) => (statSync(fichier).size / 1e6).toFixed(2) + ' Mo'
console.log(
  `${taille(source)} -> ${taille(sortie)} : ${triangles} triangles, ` +
    `${racine.listSkins().length} peau(x), ${racine.listAnimations().length} animations`,
)
