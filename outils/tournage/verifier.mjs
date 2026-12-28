// La vidéo se lit-elle, avec son image et son son ? La joue trois secondes, puis va au milieu et à la fin.
// node verifier.mjs film.mp4
import { pageDeVideos } from './commun.mjs'
const { p, fermer } = await pageDeVideos({ '/v.mp4': process.argv[2] })
try {
  console.log(JSON.stringify(await p.evaluate(async () => {
    const v = document.body.appendChild(document.createElement('video')); v.muted = true; v.src = '/v.mp4'
    await new Promise((o, n) => { v.onloadedmetadata = o; v.onerror = () => n(new Error('illisible')) })
    const r = { duree: v.duration, taille: [v.videoWidth, v.videoHeight] }
    await v.play(); await new Promise((o) => setTimeout(o, 3000)); r.lu = v.currentTime
    const q = v.getVideoPlaybackQuality(); Object.assign(r, { images: q.totalVideoFrames, perdues: q.droppedVideoFrames, octetsDeSon: v.webkitAudioDecodedByteCount })
    v.pause(); for (const t of [v.duration / 2, v.duration - 0.5]) { v.currentTime = t; await new Promise((o) => (v.onseeked = o)) }
    return { ...r, vaJusqua: v.currentTime }
  })))
} finally { await fermer() }
