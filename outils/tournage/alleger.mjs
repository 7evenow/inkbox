// Une version légère d'une vidéo, en 720p à 30 images par seconde, sous 20 Mio : la limite pour l'envoyer dans l'app.
// node alleger.mjs film.mp4 [film-leger.mp4]
import fs from 'node:fs'
import { pageDeVideos } from './commun.mjs'
const [de, vers = de.replace(/\.mp4$/, '-leger.mp4')] = process.argv.slice(2), LIMITE = 20 * 1024 * 1024
const { p, fermer } = await pageDeVideos({ '/v.mp4': de })
try {
  // Le débit se déduit de la durée, avec une marge : l'encodeur dépasse un peu ce qu'on lui demande.
  const duree = await p.evaluate(async () => { const v = document.createElement('video'); v.src = '/v.mp4'; await new Promise((o, n) => { v.onloadedmetadata = o; v.onerror = () => n(new Error('illisible')) }); return v.duration })
  for (let debit = Math.min(4e6, (LIMITE * 8 * 0.9) / duree - 96e3); ; debit *= 0.85) {
    const recu = p.waitForEvent('download', { timeout: 200000 })
    const octets = await p.evaluate(async (debit) => {
      const MB = await import('/mb.mjs'), blob = await (await fetch('/v.mp4')).blob()
      const input = new MB.Input({ source: new MB.BlobSource(blob), formats: MB.ALL_FORMATS }), output = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new MB.BufferTarget() })
      const c = await MB.Conversion.init({ input, output, video: { width: 1280, height: 720, fit: 'fill', frameRate: 30, codec: 'avc', bitrate: debit, forceTranscode: true }, audio: { codec: 'aac', bitrate: 96e3, forceTranscode: true } })
      await c.execute()
      Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([output.target.buffer], { type: 'video/mp4' })), download: 'x.mp4' }).click()
      return output.target.buffer.byteLength
    }, Math.round(debit))
    await (await recu).saveAs(vers)
    console.log(vers, (octets / 1048576).toFixed(1), 'Mio pour', duree.toFixed(1), 's, à', Math.round(debit / 1000), 'kbit/s')
    if (octets < LIMITE) break
  }
} finally { await fermer() }
