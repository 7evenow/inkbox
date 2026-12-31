// Le corps commun et ses habits : un tissu a deux faces, il peut être peint, et un tissu posé sur un autre passe devant lui.
in vec3 tissu;  // peint ou non ; la matière de son envers, en comptant de 1 ; de combien il passe devant, en mètres
in vec3 cuit;   // par sommet : le creux (occlusion), la rugosité (-1 : au jugé du look), le métal
in vec3 fixe;   // sa place au repos : ses pans bougent, le grain de leur étoffe reste accroché à eux

out vec2 vUv;
flat out vec2 vTissu;
out vec3 vCuit;

void main() {
  vec3 la = suivre();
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
