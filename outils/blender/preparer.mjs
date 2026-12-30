// Les modèles du jeu sont compressés (meshopt), ce que Blender installé par pip ne sait pas lire.
// Il pose au passage les retouches faites dans l'éditeur (corrections.json à côté du modèle), avec la règle du jeu.
// node outils/blender/preparer.mjs src/persos/deuxieme/deuxieme.glb sortie.glb
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dequantize } from '@gltf-transform/functions'
import { MeshoptDecoder } from 'meshoptimizer'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import * as THREE from 'three'
import { corriger } from '../../src/affichage/corrections.ts'

const [source, sortie] = process.argv.slice(2)
if (!source || !sortie) throw new Error('usage : node outils/blender/preparer.mjs modele.glb sortie.glb')
await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
const doc = await io.read(source)
await doc.transform(dequantize())
doc.createExtension(EXTMeshoptCompression).dispose()
retoucher(doc, join(dirname(source), 'corrections.json'))
await io.write(sortie, doc)

/** Passe les animations retouchées par `corriger`, comme le jeu à la lecture du modèle, et réécrit leurs pistes. */
function retoucher(doc, fichier) {
  if (!existsSync(fichier)) return
  const corrections = JSON.parse(readFileSync(fichier, 'utf8'))
  // Les corrections nomment les os comme le jeu les lit : « bras.D » y devient « brasD ».
  const nom3 = (noeud) => THREE.PropertyBinding.sanitizeNodeName(noeud.getName())
  const noeuds = new Map(doc.getRoot().listNodes().map((n) => [nom3(n), n]))
  const boucles = {}
  for (const noeud of noeuds.values()) {
    const infos = noeud.getExtras().animations
    if (infos) Object.assign(boucles, JSON.parse(infos))
  }
  const repos = (os) => {
    const n = noeuds.get(os)
    return n ? { quaternion: new THREE.Quaternion().fromArray(n.getRotation()), position: new THREE.Vector3().fromArray(n.getTranslation()) } : null
  }
  const CHEMINS = { rotation: 'quaternion', translation: 'position' }
  for (const animation of doc.getRoot().listAnimations()) {
    const correction = corrections[animation.getName()]
    if (!correction) continue
    const canaux = new Map(animation.listChannels().map((c) => [`${nom3(c.getTargetNode())}.${CHEMINS[c.getTargetPath()]}`, c]))
    const pistes = [...canaux].map(([nom, canal]) => {
      const piste = canal.getSampler()
      const Piste = canal.getTargetPath() === 'rotation' ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack
      return new Piste(nom, piste.getInput().getArray(), piste.getOutput().getArray())
    })
    const clip = new THREE.AnimationClip(animation.getName(), -1, pistes)
    const corrige = corriger(clip, correction, Boolean(boucles[animation.getName()]?.boucle), repos)
    for (const neuve of corrige.tracks) {
      if (pistes.includes(neuve)) continue
      const [os, quoi] = neuve.name.split('.')
      const accesseur = (type, valeurs) => doc.createAccessor().setType(type).setArray(new Float32Array(valeurs)).setBuffer(doc.getRoot().listBuffers()[0])
      const piste = doc.createAnimationSampler().setInput(accesseur('SCALAR', neuve.times)).setOutput(accesseur(quoi === 'quaternion' ? 'VEC4' : 'VEC3', neuve.values))
      animation.addSampler(piste)
      let canal = canaux.get(neuve.name)
      if (!canal) {
        canal = doc.createAnimationChannel().setTargetNode(noeuds.get(os)).setTargetPath(quoi === 'quaternion' ? 'rotation' : 'translation')
        animation.addChannel(canal)
      }
      canal.setSampler(piste)
    }
  }
}
