#!/usr/bin/env bash
# Renders the Full Send sounds from the nitro layers: deeper, thicker and with more drive than the nitro.
# The charge has a 0.3 s rise (`chargeSeconds` in junkburner.json). The game stops it at the launch.
set -euo pipefail
cd "$(dirname "$0")/.."
IN=public/assets/audio/truck-lab/nitro
OUT=public/assets/audio/full-send
RATE=44100

# deep <semitones>: plays a layer slower, so it is lower and longer.
deep() { awk -v r=$RATE -v s="$1" 'BEGIN { printf "asetrate=%d,aresample=%d", r * 2 ^ (s / 12), r }'; }
MONO="aformat=channel_layouts=mono"
DRIVE="volume=9dB,asoftclip=type=tanh"

for take in 1 2; do
  skip=$(awk -v t=$take 'BEGIN { print (t - 1) * 0.9 }')
  roar="atrim=start=$skip,asetpts=PTS-STARTPTS,$MONO"

  # The burner opens: the volume and the lowpass go up together.
  ffmpeg -v error -y -i $IN-roar-0.ogg -i $IN-rumble-0.ogg -i $IN-flutter-0.ogg -filter_complex "
    [0]$roar,$(deep -9),asplit[a][b];
    [a]lowpass=f=350,afade=t=in:d=0.12[low];
    [b]afade=t=in:d=0.3:curve=cub[open];
    [1]$roar,$(deep -7),afade=t=in:d=0.2[rumble];
    [2]$roar,$(deep -7),afade=t=in:d=0.3:curve=qua,volume=-4dB[flutter];
    [low][open][rumble][flutter]amix=inputs=4:normalize=0,$DRIVE,highpass=f=30,lowpass=f=3500,
    afade=t=in:d=0.3:curve=qsin,atrim=end=0.36,afade=t=out:st=0.34:d=0.02" \
    -c:a libvorbis -q:a 5 "$OUT/charge-$take.ogg"

  # The kick, then a thick roar for 0.7 s, then the tail.
  ffmpeg -v error -y -i $IN-whoomp-0.ogg -i $IN-bang-0.ogg -i $IN-roar-0.ogg -i $IN-rumble-0.ogg \
    -i $IN-jet-0.ogg -i $IN-tail-0.ogg -f lavfi -i "sine=f=48:r=$RATE:d=0.35" -filter_complex "
    [0]$MONO,$(deep -7),volume=3dB[whoomp];
    [1]$MONO,$(deep -8),volume=2dB[bang];
    [2]$roar,asplit[r1][r2];
    [r1]$(deep -7),volume=1dB[roar];
    [r2]$(deep -14),volume=1dB[sub];
    [3]$roar,$(deep -7)[rumble];
    [4]$roar,$(deep -5),volume=-7dB[jet];
    [roar][sub][rumble][jet]amix=inputs=4:normalize=0,atrim=end=1.4,
    afade=t=in:d=0.02,afade=t=out:st=0.45:d=0.9:curve=qsin[body];
    [5]$MONO,$(deep -7),adelay=600,volume=-3dB[tail];
    [6]volume=12dB,afade=t=in:d=0.004,afade=t=out:st=0.05:d=0.3[kick];
    [whoomp][bang][body][tail][kick]amix=inputs=5:normalize=0,$DRIVE,highpass=f=28,lowpass=f=6000,
    atrim=end=1.5,afade=t=out:st=1.1:d=0.4" \
    -c:a libvorbis -q:a 5 "$OUT/launch-$take.ogg"
done
