// La première passe : chaque surface écrit ce qu'elle est, sans choisir de style.
//   image 0 : couleur au soleil, et sa famille (`FAMILLES`)
//   image 1 : couleur à l'ombre, et le numéro de la pièce (pour les contours)
//   image 2 : sa normale (2 nombres), de combien elle est tournée vers le soleil, et si le soleil la voit
// Les looks (looks.js) ne travaillent que sur ces trois images et la profondeur.
import * as THREE from 'three'

export const FAMILLES = { ciel: 0, peau: 1, cheveux: 2, tissu: 3, dessin: 4, sol: 5, mur: 6, ville: 7, accent: 8, fenetre: 9, enseigne: 10, allumee: 11 }

export const partages = {
  uSoleil: { value: new THREE.Vector3(0.5, 0.7, 0.5).normalize() },
  uOmbre: { value: null },
  uVersOmbre: { value: new THREE.Matrix4() },
  uDoux: { value: 1 },
  uVent: { value: 0 },
  uHeure: { value: 0 },
  uOrtho: { value: 1 },   // la vue d'ombre en cours : 1 parallèle (le soleil), 0 depuis une lampe
}

/** Un tissu posé sur un autre passe devant lui, vu de l'endroit : un pli du dessous ne le perce pas. */
const DEVANT = `uniform vec3 uDevant;
#ifdef TOILE
  in float aHaut;
#else
  #define aHaut position.y
#endif
vec4 devant(vec4 p, vec4 la, vec3 n) {
  vec3 vers = normalize(cameraPosition - la.xyz);
  vec4 d = projectionMatrix * viewMatrix * (la + vec4(vers * uDevant.x * smoothstep(-uDevant.y, -uDevant.z, -aHaut) * smoothstep(.0, .25, dot(normalize(n), vers)), 0.));
  p.z = d.z / d.w * p.w;
  return p;
}`

const SOMMETS = `#include <common>
#include <skinning_pars_vertex>
out vec3 vN; out vec3 vP; out vec2 vUv; out vec3 vRepos;
${DEVANT}
#ifdef VENT
  uniform float uVent, uHeure;
  in vec2 aVent;   // de combien ce point cède (0 à la racine), et le décalage propre à sa mèche
#endif
void main() {
  vUv = uv;
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 la = modelMatrix * vec4(transformed, 1.);
  // Le point au repos, avant tout mouvement : un grain accroché là ne glisse pas sur la surface.
  #ifdef TOILE
    vRepos = vec3(uv * .5, 0.);
  #elif defined(USE_SKINNING)
    vRepos = position;
  #else
    vRepos = la.xyz;
  #endif
  #ifdef VENT
    // Le vent dans les cheveux : chaque mèche plie depuis sa racine, à son propre rythme, et la pointe suit en retard
    // (app.js, assouplir). Par rafales.
    float souffle = uVent * (.65 + .35 * sin(uHeure * 1.3) * sin(uHeure * .57 + 1.));
    float w = aVent.x, t = uHeure * 3.6 + aVent.y - w * 2.4;
    la.xyz += vec3(.028 + .009 * sin(t), .011 * sin(t * 1.17 + 1.3) + .006 * w, .014 * sin(t * .83 + 2.1)) * w * souffle;
  #endif
  vP = la.xyz; vN = mat3(modelMatrix) * objectNormal;
  gl_Position = devant(projectionMatrix * viewMatrix * la, la, vN);
  #ifdef DESSIN
    vec4 d = projectionMatrix * viewMatrix * (la + vec4(normalize(cameraPosition - la.xyz) * DESSIN, 0.));
    gl_Position.z = d.z / d.w * gl_Position.w;
  #endif
}`

const SORTIE = `
layout(location = 0) out highp vec4 sClair;
layout(location = 1) out highp vec4 sOmbre;
layout(location = 2) out highp vec4 sForme;
layout(location = 3) out highp vec4 sRepos;
in vec3 vRepos;
uniform vec3 uSoleil;
uniform highp sampler2DShadow uOmbre;
uniform mat4 uVersOmbre;
uniform float uDoux;

vec2 plier(vec3 n) {
  n /= abs(n.x) + abs(n.y) + abs(n.z);
  vec2 p = n.z >= 0. ? n.xy : (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.);
  return p * .5 + .5;
}
float auSoleil(vec3 p, vec3 n) {
  vec4 q = uVersOmbre * vec4(p + n * .025, 1.);
  vec3 c = q.xyz / q.w * .5 + .5;
  if (max(abs(c.x - .5), abs(c.y - .5)) > .5 || c.z > 1.) return 1.;
  c.z -= .0006;
  float somme = 0., pas = uDoux / 2048.;
  for (int x = -2; x <= 1; x++) for (int y = -2; y <= 1; y++) somme += texture(uOmbre, vec3(c.xy + (vec2(x, y) + .5) * pas, c.z));
  return somme / 16.;
}
void ecrire(vec3 clair, vec3 ombre, float famille, float numero, vec3 n, vec3 p, float debut) {
  sClair = vec4(clair, famille);
  sOmbre = vec4(ombre, numero);
  sForme = vec4(plier(n), dot(n, uSoleil) - debut, auSoleil(p, n));
  sRepos = vec4(vRepos, 1.);
}`

const vent = () => ({ uVent: partages.uVent, uHeure: partages.uHeure })
const commun = () => ({ uSoleil: partages.uSoleil, uOmbre: partages.uOmbre, uVersOmbre: partages.uVersOmbre, uDoux: partages.uDoux })
const c = (t) => ({ value: new THREE.Vector3(...t).divideScalar(255) })

/** Une pièce du perso. */
export function duPerso({ clair, ombre, debut = 0 }, { dessin, couche = 0, envers, cartes, devant = [0, 1, 0], famille, numero, toile }) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    side: THREE.DoubleSide,
    defines: { ...(dessin && { DESSIN: (0.004 + couche * 5e-5).toFixed(6) }), ...(cartes && { CARTES: 1 }), ...(envers && { ENVERS: 1 }), ...(toile && { TOILE: 1 }), ...(famille === FAMILLES.cheveux && { VENT: 1 }) },
    uniforms: { ...commun(), ...vent(), uClair: c(clair), uOmbreT: c(ombre), uClairE: c((envers ?? { clair }).clair), uOmbreE: c((envers ?? { ombre }).ombre), uDebut: { value: debut }, uDevant: { value: new THREE.Vector3(...devant) }, uFamille: { value: famille }, uNumero: { value: numero }, uCarte: { value: cartes?.[0] ?? null }, uCarteOmbre: { value: cartes?.[1] ?? null } },
    vertexShader: SOMMETS,
    fragmentShader: `uniform vec3 uClair, uOmbreT, uClairE, uOmbreE; uniform float uDebut, uFamille, uNumero; uniform sampler2D uCarte, uCarteOmbre;
      in vec3 vN; in vec3 vP; in vec2 vUv;
      ${SORTIE}
      void main() {
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.);
        vec3 clair = uClair, ombre = uOmbreT;
        #ifdef CARTES
          clair = texture(uCarte, vUv).rgb; ombre = texture(uCarteOmbre, vUv).rgb;
        #endif
        #ifdef ENVERS
          if (!gl_FrontFacing) { clair = uClairE; ombre = uOmbreE; }
        #endif
        ecrire(clair, ombre, uFamille, uNumero + (gl_FrontFacing ? 0. : 1.), n, vP, uDebut);
      }`,
  })
}

/** Une pièce du décor. `motif` : 0 uni, 1 dallage, 2 fenêtres, 3 enseigne. */
export function duDecor(clair, ombre, famille, numero, motif = 0, carte = null) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    defines: { MOTIF: motif },
    uniforms: { ...commun(), uClair: c(clair), uOmbreT: c(ombre), uFamille: { value: famille }, uNumero: { value: numero }, uCarte: { value: carte } },
    vertexShader: SOMMETS.replace(DEVANT, '').replace('devant(projectionMatrix * viewMatrix * la, la, vN)', 'projectionMatrix * viewMatrix * la'),
    fragmentShader: `uniform vec3 uClair, uOmbreT; uniform float uFamille, uNumero; uniform sampler2D uCarte;
      in vec3 vN; in vec3 vP; in vec2 vUv;
      ${SORTIE}
      float tirer(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main() {
        vec3 n = normalize(vN);
        vec3 clair = uClair, ombre = uOmbreT;
        float famille = uFamille;
        #if MOTIF == 1
          if (n.y > .5) {
            vec2 p = vP.xz, pixel = fwidth(p);
            float dalle = tirer(floor(p) + 7.);
            float f = 1. - .035 * step(.62, dalle) - .035 * step(.86, dalle);
            vec2 d = abs(fract(p + .5) - .5), demi = max(vec2(.011), pixel * .5);
            vec2 t = (1. - smoothstep(demi - pixel * .5, demi + pixel * .5, d)) * min(vec2(1.), .022 / pixel);
            f *= 1. - .14 * max(t.x, t.y);
            clair *= f; ombre *= f;
          }
        #elif MOTIF == 2
          if (abs(n.y) < .5) {
            float le = abs(n.x) > .5 ? vP.z : vP.x;
            vec2 case_ = vec2(2.1, 3.), ou = vec2(le, vP.y) / case_;
            vec2 d = (fract(ou) - .5) * case_;
            if (abs(d.x) < .58 && abs(d.y) < .95) {
              float sort = tirer(floor(ou) + uNumero);
              famille = sort > .68 ? 11. : 9.;
              clair = sort > .68 ? vec3(.62, .66, .86) : vec3(.55, .57, .8);
              ombre = vec3(.38, .37, .62);
              if (abs(d.x) < .04 || abs(d.x) > .5 || abs(d.y) > .87) { clair = ombre = vec3(.16, .13, .22); famille = uFamille; }
            }
          }
        #elif MOTIF == 3
          float lettre = texture(uCarte, vUv).a;
          if (lettre > .5) { clair = vec3(1., .42, .26); ombre = vec3(.77, .26, .29); famille = 10.; }
        #endif
        ecrire(clair, ombre, famille, uNumero, n, vP, 0.);
      }`,
  })
}

/** Ce que voit le soleil : seule la profondeur compte. */
export function pourLOmbre(toile, auVent) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    side: THREE.DoubleSide,
    defines: { ...(toile && { TOILE: 1 }), ...(auVent && { VENT: 1 }) },
    uniforms: { uDevant: { value: new THREE.Vector3(0, 1, 0) }, uOrtho: partages.uOrtho, ...vent() },
    vertexShader: SOMMETS,
    // La couleur garde la distance à la source : les ombres douces s'en servent pour trouver ce qui cache, et à quelle distance.
    fragmentShader: 'uniform float uOrtho; out vec4 loin; void main() { loin = vec4(uOrtho > .5 ? gl_FragCoord.z : 1. / gl_FragCoord.w); }',
  })
}
