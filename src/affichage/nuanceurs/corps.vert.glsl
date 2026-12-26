void main() {
  vec3 la = suivre();
  poser(la);
#ifdef MOTIF
  // Un motif passe juste devant la pièce qui le porte. Tiré plus loin, il traverserait la couche du dessus.
  vec4 devant = projectionMatrix * viewMatrix * vec4(la + normalize(vVersOeil) * .006, 1.);
  gl_Position.z = devant.z / devant.w * gl_Position.w;
#endif
}
