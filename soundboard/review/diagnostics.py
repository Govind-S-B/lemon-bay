"""Inspect the OfflineAudioContext renders. No audio is included in production."""
from pathlib import Path
from scipy.io.wavfile import read,write
import numpy as np, json, sys, subprocess
root=Path(__file__).resolve().parents[2]
folder=Path(sys.argv[1])
routes,held=json.loads(subprocess.check_output(['node','--input-type=module','-e',
  'import {routes,lines} from "./audio/music.js"; console.log(JSON.stringify([routes,lines.map(l=>l.at(-2))]))'],cwd=root))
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
  if filename.stem not in ['full','links','take1','take2','take3','continuous']:continue
  p=[row for row in d['plans'] if row[1]<d['total']]
  if filename.stem=='continuous':
    assert all(row[0]>=0 for row in p) and p[-1][2]>=d['total']
  if filename.stem not in ['full','continuous']:
    assert np.max(np.abs(samples[round(p[-1][2]*rate)+16:]))<1e-6
    assert np.max(np.abs(samples[:int(.2*rate)]))<.0005
    assert np.max(np.abs(samples[int((p[-1][2]-.2)*rate):]))<.0005
  if filename.stem=='full':
    assert [i[0] for i in p]==list(range(26))+[0]
    assert abs(p[-1][1]-p[0][1]-180)<.0001
  discontinuities=[]
  # The links reel places independent pairs back to back. Only the seam
  # inside each pair exists in the game.
  seams=zip(p[::2],p[1::2]) if filename.stem=='links' else zip(p,p[1:])
  for left,right in seams:
    assert right[0] in routes[left[0]]
    assert abs(left[2]-right[1])<1e-6
    k=round(rate*right[1])
    # Audio continues under this boundary. Detect a sudden change of slope
    # and compare the step with the surrounding 20 ms of actual flute.
    delta=np.abs(np.diff(samples[k-16:k+17]))
    nearby=np.abs(np.diff(samples[k-480:k+481]))
    assert delta.max() < max(.0001,1.5*max(nearby[:450].max(),nearby[-450:].max()))
    curvature=np.abs(np.diff(samples[k-480:k+481],n=2))
    change=curvature[464:495].max()
    discontinuities.append(change)
    if not held[left[0]]:
      assert change<.0001, (left, right, change)
    else:
      # A live pitched note has nonzero curvature. Compare against the
      # neighbouring note cycles and keep a separate absolute ceiling.
      local=max(curvature[:450].max(),curvature[-450:].max())
      assert change<min(.00025,1.25*local), (left,right,change,local)
      # No momentary mute or cancellation as the fingering changes.
      w=round(.01*rate)
      energy=np.sqrt(np.mean(samples[k-2*w:k+3*w].reshape(5,w)**2,axis=1))
      assert energy.min()>.00012 and energy.min()>.15*energy.max(), (left,right,energy)
  print('Worst change in slope around a boundary',max(discontinuities))
  if filename.stem!='links':continue
  # Use the engine's actual overlapping releases for every alternate link.
  sr,mix=read(folder/'links.wav')
  edges=[]
  expected=[(i,j) for i,options in enumerate(routes) for j in options if j!=(i+1)%26]
  assert [(a[0],b[0]) for a,b in zip(p[::2],p[1::2])]==expected
  for left,right in zip(p[::2],p[1::2]):
    mid=round(sr*right[1])
    width=round(1.8*sr)
    pair=mix[mid-width:mid+width].copy()
    fade=np.linspace(0,1,180)
    pair[:180]=pair[:180]*fade
    pair[-180:]=pair[-180:]*fade[::-1]
    print('%6.2f'%(len(edges)*3.9), left[0]+1,'to',right[0]+1)
    edges.append(np.r_[pair,np.zeros(round(.3*sr),np.int16)])
  write(folder/'joins.wav',sr,np.concatenate(edges))
