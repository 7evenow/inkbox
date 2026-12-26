in vec3 repos;

out vec3 vRepos;  // où était ce sommet au repos : ses filets suivent son corps

void main() {
  vRepos = repos;
  vec3 la = suivre();
  poser(la);
#ifdef MOTIF
  // Un motif passe juste devant la pièce qui le porte.
  vec4 devant = projectionMatrix * viewMatrix * vec4(la + normalize(vVersOeil) * .006, 1.);
  gl_Position.z = devant.z / devant.w * gl_Position.w;
#endif
}
