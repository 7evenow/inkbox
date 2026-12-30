// Les particules : des pétales et des poussières qui flottent autour du perso. Tout leur mouvement est calculé
// par la carte graphique, dans les sommets : en ajouter des milliers ne coûte presque rien au processeur.
import * as THREE from 'three'

export function particules(uniforms, combien = 3000) {
  const forme = new THREE.BufferGeometry()
  let graine = 11
  const sort = () => (graine = (graine * 16807) % 2147483647) / 2147483647
  forme.setAttribute('position', new THREE.BufferAttribute(new Float32Array(combien * 3), 3))
  forme.setAttribute('graine', new THREE.BufferAttribute(Float32Array.from({ length: combien * 4 }, sort), 4))
  const matiere = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms,
    vertexShader: `in vec4 graine;
      uniform float uTemps, uEch, uNuit, uTaille, uPetales; uniform vec2 uRes; uniform vec3 uLampe;
      out float vPetale, vTourne, vLampe;
      void main() {
        vPetale = step(1. - uPetales, graine.w);
        vec3 boite = vec3(10., 3.2, 10.);
        vec3 allure = vec3(.3 + .3 * graine.w, mix(.05 * (graine.y - .5), -.24, vPetale), .07);
        vec3 p = fract(graine.xyz + allure * uTemps / boite) * boite - vec3(5., 0., 5.);
        p += vec3(sin(uTemps * .9 + graine.w * 40.), sin(uTemps * 1.3 + graine.x * 40.), cos(uTemps * .7 + graine.z * 40.)) * vec3(.18, .12, .18);
        vec4 vue = viewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * vue;
        gl_PointSize = clamp(mix(.032, .11, vPetale) * uTaille * projectionMatrix[1][1] * uRes.y * .5 / -vue.z, 2.5 * uEch * uTaille, 30. * uEch * uTaille);
        vTourne = uTemps * (1. + 2. * graine.x) + graine.z * 20.;
        vec3 q = p - uLampe;
        vLampe = smoothstep(.55, .9, -q.y / max(length(q), 1e-3)) / (1. + dot(q, q) * .12) * uNuit;
      }`,
    fragmentShader: `uniform sampler2D uProf; uniform vec2 uRes; uniform float uNuit;
      in float vPetale, vTourne, vLampe;
      out vec4 sortie;
      void main() {
        // Cachée par ce qui est devant.
        if (textureLod(uProf, gl_FragCoord.xy / uRes, 0.).r < gl_FragCoord.z) discard;
        vec2 p = gl_PointCoord * 2. - 1.;
        p = mat2(cos(vTourne), sin(vTourne), -sin(vTourne), cos(vTourne)) * p;
        if (vPetale > .5) {
          // Un pétale qui tourne sur lui-même : plus ou moins de face.
          p.y *= 1.9 + .9 * sin(vTourne * 1.7);
          float a = smoothstep(1., .75, length(p));
          vec3 c = mix(vec3(1., .5, .42), vec3(1., .74, .66), step(0., p.x));
          c = mix(c, c * vec3(.4, .38, .7), uNuit * (1. - min(vLampe * 2.5, 1.)));
          sortie = vec4(c, a);
        } else {
          float a = smoothstep(1., .2, length(p));
          vec3 c = mix(vec3(1., .97, .86), mix(vec3(.55, .66, 1.), vec3(1., .78, .42), min(vLampe * 2.5, 1.)), uNuit);
          sortie = vec4(c, a * mix(.75, .35 + min(vLampe * 2., .6), uNuit));
        }
      }`,
  })
  const points = new THREE.Points(forme, matiere)
  points.frustumCulled = false
  return points
}
