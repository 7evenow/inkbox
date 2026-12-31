// Le corps commun et ses habits : un tissu a deux faces, il peut être peint, et un tissu posé sur un autre passe devant lui.
in vec3 tissu;  // peint ou non ; la matière de son envers, en comptant de 1 ; de combien il passe devant, en mètres
in vec3 cuit;   // par sommet : le creux (occlusion), la rugosité (-1 : au jugé du look), le métal
in vec3 fixe;   // sa place au repos : ses pans bougent, le grain de leur étoffe reste accroché à eux
in vec2 auVent; // de combien il cède au vent (0 pour ce qui ne bouge pas), et le décalage propre à sa mèche

uniform vec2 uVentDeLui;  // l'heure, la force du vent
uniform vec2 uDirection;

out vec2 vUv;
flat out vec2 vTissu;
out vec3 vCuit;

void main() {
  vec3 la = suivre();
  // Ses cheveux au vent, comme sur la page des looks : x dans le sens du vent, z en travers.
  vec3 b = balancement(auVent, uVentDeLui.y, uVentDeLui.x);
  la += vec3(uDirection.x, 0., uDirection.y) * b.x + vec3(0., b.y, 0.) + vec3(-uDirection.y, 0., uDirection.x) * b.z;
  poser(la);
  vAuRepos = (uAuRepos * vec4(fixe, 1.)).xyz;
  vUv = uv;
  vTissu = tissu.xy;
  vCuit = cuit;
  vec3 vers = normalize(vVersOeil);
#ifdef MOTIF
  float avance = .006;
#else
  float avance = tissu.z * smoothstep(0., .25, dot(normalize(vNormale), vers));
#endif
  vec4 devant = projectionMatrix * viewMatrix * vec4(la + vers * avance, 1.);
  gl_Position.z = devant.z / devant.w * gl_Position.w;
}
