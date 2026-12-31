"""Optional local listening copies. Only reads the game's own produced recordings.
Usage: python3 soundboard/review/clips.py [mix27.wav] [mix31.wav]
"""
from pathlib import Path
import sys,subprocess
root=Path.home()/'Music/Lemon Bay'
dest=Path(__file__).resolve().parents[1]/'.listening'
dest.mkdir(exist_ok=True)
def clip(name, file, start, seconds):
    if not file.exists():
        print('Skipping',file)
        return
    subprocess.run(['ffmpeg','-v','error','-y','-ss',str(start),'-i',str(file),'-t',str(seconds),
                    '-ar','24000','-ac','1',str(dest/(name+'.wav'))],check=True)
clip('morning', root/'Bay Sessions/01 Morning by the Bay.wav',0,18)
clip('ferry', root/'Bay Sessions/02 The Little Ferry.wav',14,46)
clip('footpaths', root/'Footpaths/Through the Grass.wav',0,80)
if len(sys.argv)>1:clip('previous', Path(sys.argv[1]),0,180)
if len(sys.argv)>2:clip('mix31', Path(sys.argv[2]),0,180)
