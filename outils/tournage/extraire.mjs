// Des images prises dans le fichier vidéo lui-même, réunies sur une planche : pour voir ce qui a vraiment été filmé.
// node extraire.mjs film.mp4 planche.jpg 12.3 12.5 58.8
import fs from 'node:fs'
import { pageDeVideos } from './commun.mjs'
const [film, planche, ...temps] = process.argv.slice(2)
const { p, fermer } = await pageDeVideos({ '/v.mp4': film })
try {
  const image = await p.evaluate(async (temps) => {
    const v = document.createElement('video'); v.muted = true; v.src = '/v.mp4'; await new Promise((o, n) => { v.onloadeddata = o; v.onerror = () => n(new Error('illisible')) })
    const [l, h] = [960, Math.round((960 * v.videoHeight) / v.videoWidth)], c = Object.assign(document.createElement('canvas'), { width: 2 * l, height: h * Math.ceil(temps.length / 2) }), g = c.getContext('2d')
    for (const [i, t] of temps.entries()) {
      v.currentTime = t + 0.002; await new Promise((o) => (v.onseeked = o))
      g.drawImage(v, (i % 2) * l, (i >> 1) * h, l - 2, h - 2); g.fillStyle = '#ff0'; g.font = 'bold 26px sans-serif'; g.fillText(t, (i % 2) * l + 8, (i >> 1) * h + 30)
    }
    return c.toDataURL('image/jpeg', 0.9).split(',')[1]
  }, temps.map(Number))
  fs.writeFileSync(planche, Buffer.from(image, 'base64'))
} finally { await fermer() }
