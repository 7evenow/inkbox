cd /tmp/essai; export NODE_PATH=$(npm root -g); rm -rf va vb
for r in 0 1 2; do node film2.cjs va 0 1500 60 960 600 3 $r & done; wait
for r in 0 1 2; do VUE=1 LENT=.4 node film2.cjs vb 0 2500 30 960 600 3 $r & done; wait
ffmpeg -y -loglevel error -framerate 60 -i va/%05d.jpg -framerate 30 -i vb/%05d.jpg -filter_complex "[0]fps=60[a];[1]fps=60[b];[a][b]concat=n=2:v=1,format=yuv420p" -c:v libx264 -crf 20 -preset medium -movflags +faststart combat2.mp4; ls -la combat2.mp4; ls va vb | wc -l
