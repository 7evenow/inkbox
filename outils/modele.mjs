// Ce qu'il faut pour préparer un modèle 3D pour le jeu : même modèle, même allure, fichier bien plus petit.
import { Logger, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { cloneDocument, dedup, prune, quantize, reorder } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'

/** Écart en dessous duquel une valeur d'animation est jugée égale à la pose de repos. */
const ECART_REPOS = 1e-3
const RIEN_DE_PERDU = { keepExtras: true, keepAttributes: true }

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready])
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })

/** Lit un modèle tel que Blender l'a écrit, et l'allège. */
export async function lire(source) {
  const doc = await io.read(source)
  doc.setLogger(new Logger(Logger.Verbosity.WARN))
  await doc.transform(
    retirerPistesImmobiles,
    reorder({ encoder: MeshoptEncoder, target: 'size' }),
    // Une seule échelle pour toutes les pièces : elles gardent le même squelette.
    quantize({
      pattern: /^(POSITION|TEXCOORD|JOINTS|WEIGHTS|COLOR|_CUIT)(_\d+)?$/,
      quantizationVolume: 'scene',
      quantizePosition: 14,
    }),
    // Une matière se reconnaît à son nom : deux qui se ressemblent dans le fichier restent deux.
    dedup({ keepUniqueNames: true }),
    prune(RIEN_DE_PERDU),
  )
  return doc
}

/**
 * Une partie d'un modèle déjà allégé : les pièces et les animations choisies, au même endroit et à la même échelle.
 * `os` : ceux que chaque animation bouge encore ; sans animation, ceux qu'il garde. `tenue` : il n'en change jamais, et ne garde que ce qu'il porte. `matieres` : le nouveau nom de chacune.
 */
export async function extraire(modele, { pieces, animations, os = () => true, tenue, matieres = (nom) => nom }) {
  const doc = cloneDocument(modele)
  const racine = doc.getRoot()
  for (const noeud of racine.listNodes()) {
    const { animations: infos, ...reste } = noeud.getExtras()
    if (noeud.getMesh()) {
      const formes = (reste.formes ?? '').split('+').filter(Boolean)
      if (!pieces(noeud.getName(), reste) || (tenue && !formes.every((forme) => tenue.includes(forme)))) noeud.dispose()
      else if (tenue) noeud.setExtras({ ...reste, formes: '' })
    }
    if (infos) noeud.setExtras({ ...reste, animations: JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(infos)).filter(([nom]) => animations(nom)))) })
  }
  for (const matiere of racine.listMaterials()) matiere.setName(matieres(matiere.getName()))
  for (const animation of racine.listAnimations()) {
    const nom = animation.getName()
    for (const canal of animation.listChannels()) {
      if (animations(nom) && os(canal.getTargetNode().getName(), nom)) continue
      canal.getSampler().dispose()
      canal.dispose()
    }
    if (animation.listChannels().length === 0) animation.dispose()
  }
  for (const noeud of racine.listNodes()) if (!os(noeud.getName())) noeud.dispose()
  await doc.transform(prune({ ...RIEN_DE_PERDU, keepLeaves: true }))
  return doc
}

/** Écrit un modèle, compressé comme three.js sait le lire (décodeur Meshopt). Renvoie ce qu'il contient, en une phrase. */
export async function ecrire(doc, sortie) {
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  await io.write(sortie, doc)
  const racine = doc.getRoot()
  const pieces = racine.listMeshes().flatMap((maillage) => maillage.listPrimitives())
  const triangles = pieces.reduce((total, piece) => total + piece.getIndices().getCount() / 3, 0)
  return `${pieces.length} pièces, ${triangles} triangles, ${racine.listAnimations().length} animations`
}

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

/** Ouvre un modèle déjà allégé, sans rien y changer. */
export const ouvrir = (source) => io.read(source)
