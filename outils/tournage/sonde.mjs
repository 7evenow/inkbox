// Le navigateur dessine-t-il avec la carte graphique ? Sans fenêtre, avec fenêtre, puis au processeur pour comparer.
// node sonde.mjs
import { chromium } from 'playwright-core'
import http from 'node:http'
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end('<!doctype html><title>sonde</title><canvas id=c></canvas>') })
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok))
const url = `http://127.0.0.1:${srv.address().port}/`
async function sonde(nom, options) {
  const b = await chromium.launch({ channel: 'chrome', ...options })
  try {
    const p = await b.newPage()
    await p.goto(url)
    const r = await p.evaluate(async () => {
      const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' })
      const x = gl?.getExtension('WEBGL_debug_renderer_info')
      const webgl = gl ? { vendor: gl.getParameter(x.UNMASKED_VENDOR_WEBGL), renderer: gl.getParameter(x.UNMASKED_RENDERER_WEBGL), timer: !!gl.getExtension('EXT_disjoint_timer_query_webgl2') } : null
      let webgpu = 'absent'
      if (navigator.gpu) {
        const a = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })
        if (a) {
          const i = a.info; webgpu = { vendor: i.vendor, architecture: i.architecture, description: i.description, fallback: i.isFallbackAdapter }
          // Un vrai calcul, relu, pour savoir que l'appareil travaille.
          const d = await a.requestDevice()
          const m = d.createShaderModule({ code: `@group(0) @binding(0) var<storage,read_write> v: array<f32>;
            @compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) { var x = f32(id.x); for (var i = 0; i < 4000; i++) { x = fract(sin(x) * 43758.5); } v[id.x] = x; }` })
          const n = 1 << 20
          const buf = d.createBuffer({ size: n * 4, usage: GPUBufferUsage.STORAGE })
          const pipe = d.createComputePipeline({ layout: 'auto', compute: { module: m, entryPoint: 'main' } })
          const g = d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: buf } }] })
          const t = performance.now()
          const e = d.createCommandEncoder(); const c = e.beginComputePass(); c.setPipeline(pipe); c.setBindGroup(0, g); c.dispatchWorkgroups(n / 64); c.end()
          d.queue.submit([e.finish()]); await d.queue.onSubmittedWorkDone()
          webgpu.calculMs = +(performance.now() - t).toFixed(1)
        }
      }
      // Cadence de l'affichage
      const dts = []; let av = await new Promise(requestAnimationFrame)
      for (let i = 0; i < 90; i++) { const n = await new Promise(requestAnimationFrame); dts.push(n - av); av = n }
      dts.sort((a, b) => a - b)
      return { webgl, webgpu, cadenceMs: +dts[45].toFixed(2), dpr: devicePixelRatio, ecran: [screen.width, screen.height] }
    })
    return [nom, b.version(), r]
  } finally { await b.close() }
}
const res = await Promise.allSettled([
  sonde('sans fenêtre', { headless: true }),
  sonde('avec fenêtre', { headless: false }),
  sonde('processeur forcé', { headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu'] }),
])
for (const r of res) console.log(JSON.stringify(r.value ?? String(r.reason), null, 1))
srv.close()
