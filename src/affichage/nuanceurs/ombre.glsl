out highp vec4 loin;
/** Ce que voit une source : à quelle distance. Le soleil a une vue parallèle, une lampe non. */
void noter() { loin = vec4(gl_FragCoord.w == 1. ? gl_FragCoord.z : 1. / gl_FragCoord.w); }
