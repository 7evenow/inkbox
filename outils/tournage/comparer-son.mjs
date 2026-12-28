// Le son de deux vidéos : ce qui sature, et les secondes dont le niveau change de plus de 0,3 dB.
// node comparer-son.mjs avant.mp4 apres.mp4
import { pageDeVideos } from './commun.mjs'
const { p, fermer } = await pageDeVideos({ '/a.mp4': process.argv[2], '/b.mp4': process.argv[3] })
try {
  console.log(JSON.stringify(await p.evaluate(async () => {
    const c = new OfflineAudioContext(2, 48000, 48000), lire = async (u) => (await c.decodeAudioData(await (await fetch(u)).arrayBuffer())).getChannelData(0)
    const sons = [await lire('/a.mp4'), await lire('/b.mp4')], secondes = []
    const [avant, apres] = sons.map((d) => { let [crete, auDela] = [0, 0]; for (const e of d) { const v = Math.abs(e); crete = Math.max(crete, v); if (v > 1) auDela++ } return { crete: +crete.toFixed(3), echantillonsSatures: auDela } })
    for (let k = 0; k < Math.floor(Math.min(...sons.map((d) => d.length)) / 48000); k++) {
      const [x, y] = sons.map((d) => { let q = 1e-12; for (let i = k * 48000; i < (k + 1) * 48000; i++) q += d[i] ** 2; return q }), db = 10 * Math.log10(y / x)
      if (Math.abs(db) > 0.3) secondes.push([k, db.toFixed(1) + ' dB'])
    }
    return { avant, apres, secondes }
  })))
} finally { await fermer() }
