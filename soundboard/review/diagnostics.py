"""Inspect the OfflineAudioContext renders. No audio is included in production."""
from pathlib import Path
from scipy.io.wavfile import read,write
import numpy as np, json, sys, subprocess
root=Path(__file__).resolve().parents[2]
folder=Path(sys.argv[1])
routes=json.loads(subprocess.check_output(['node','--input-type=module','-e',
  'import {routes} from "./audio/music.js"; console.log(JSON.stringify(routes))'],cwd=root))
for filename in sorted(folder.glob('*.json')):
  if not filename.with_suffix('.raw').exists():continue
  d=json.loads(filename.read_text())
  rate=d['sampleRate']
  samples=np.memmap(filename.with_suffix('.raw'),np.float32,mode='r')
  assert len(samples)==rate*d['total'] and np.isfinite(samples).all()
  assert d['peak']<.98 and d['rms']>.001
  cpu=np.array([c[-1] for c in d['cpu']])
  print(filename.stem, 'peak %.2f dBFS'%(20*np.log10(d['peak'])), 'RMS %.2f dBFS'%(20*np.log10(d['rms'])),
        'source buffers playing at once', d['maxVoices'], 'bytes', d['maxPlayingBytes'],
        'scheduling and synthesis %.2f ms/s'%(cpu.sum()/d['total']), 'p50/p95/max ms',np.percentile(cpu,[50,95,100]))
  if filename.stem!='full':continue
  p=d['plans']
  assert [i[0] for i in p]==list(range(26))+[0]
  assert abs(p[-1][1]-p[0][1]-180)<.0001
  discontinuities=[]
  for left,right in zip(p,p[1:]):
    assert abs(left[2]-right[1])<1e-6
    k=round(rate*right[1])
    discontinuities.append(np.max(np.abs(np.diff(samples[k-16:k+17]))))
  assert max(discontinuities)<.0001
  print('Worst boundary step',max(discontinuities))
  # Hear every non-sequential option using the two actual breaths at the join.
  # Extract 1.8 s leading in and 1.8 s coming out. Preserve the whole rest.
  sr,mix=read(folder/'full.wav')
  def around(t,start,end):
    return mix[round(sr*(t+start)):round(sr*(t+end))].copy()
  edges=[]
  for i,options in enumerate(routes):
    for j in options:
      if j==(i+1)%26:continue
      pair=np.r_[around(p[i][2],-1.8,0),around(p[j][1],0,1.8)]
      fade=np.linspace(0,1,180)
      pair[:180]=pair[:180]*fade
      pair[-180:]=pair[-180:]*fade[::-1]
      print('%6.2f'%(len(edges)*3.9), i+1,'to',j+1)
      edges.append(np.r_[pair,np.zeros(round(.3*sr),np.int16)])
  write(folder/'joins.wav',sr,np.concatenate(edges))
