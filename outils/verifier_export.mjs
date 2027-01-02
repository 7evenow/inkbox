// relit le GLB avec three, image par image, et compare la place de chaque os a ce que Blender montre
import fs from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
const [glb, ref] = process.argv.slice(2), b = fs.readFileSync(glb)
const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '')
const attendu = JSON.parse(fs.readFileSync(ref)), os = {}
g.scene.traverse((o) => { os[o.name] = o })
const mix = new THREE.AnimationMixer(g.scene), v = new THREE.Vector3()
for (const clip of g.animations) {
  mix.stopAllAction(); const a = mix.clipAction(clip); a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; a.play()
  let pire = [0, '', 0], n = 0
  attendu[clip.name].forEach((image, k) => {
    mix.setTime(0); a.reset().play(); mix.setTime(k / 60 >= clip.duration ? clip.duration - 1e-6 : k / 60); g.scene.updateMatrixWorld(true)
    for (const [nom, p] of Object.entries(image)) { const o = os[nom]; if (!o) continue; n++; const d = o.getWorldPosition(v).distanceTo(new THREE.Vector3(...p)) * 100; if (d > pire[0]) pire = [d, nom, k] }
  })
  console.log('VERIF', clip.name, clip.duration.toFixed(3), 's,', clip.tracks.length, 'pistes, pire ecart', pire[0].toFixed(2), 'cm', pire[1], 'image', pire[2], `(${n} mesures)`)
}
