const N = 256;
const hann = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)));
const rev = Array.from({ length: N }, (_, i) =>
  parseInt(i.toString(2).padStart(8, '0').split('').reverse().join(''), 2),
);
const re = new Float64Array(N),
  im = new Float64Array(N);
const wr = Float64Array.from(hann, (_, i) => Math.cos((-2 * Math.PI * i) / N));
const wi = Float64Array.from(hann, (_, i) => Math.sin((-2 * Math.PI * i) / N));
function spectrum(x, center) {
  im.fill(0);
  for (let i = 0; i < N; i++) re[rev[i]] = (x[center - N / 2 + i] || 0) * hann[i];
  for (let step = 2; step <= N; step *= 2) {
    for (let i = 0; i < N; i += step)
      for (let j = 0; j < step / 2; j++) {
        const a = i + j,
          b = a + step / 2,
          t = (j * N) / step;
        const u = wr[t] * re[b] - wi[t] * im[b],
          v = wi[t] * re[b] + wr[t] * im[b];
        re[b] = re[a] - u;
        im[b] = im[a] - v;
        re[a] += u;
        im[a] += v;
      }
  }
}
const db = (x) => 20 * Math.log10(Math.max(1e-6, x));
export function plot(canvas, buffer, big = false) {
  const g = canvas.getContext('2d'),
    x = buffer.getChannelData(0);
  const left = big ? 65 : 0,
    top = big ? 18 : 0,
    w = canvas.width - left - (big ? 18 : 0),
    h = canvas.height - top - (big ? 35 : 0);
  const pixels = g.createImageData(w, h);
  let sum = 0,
    moment = 0,
    power = 0,
    peak = 0;
  const envelope = [];
  for (let col = 0; col < w; col++) {
    const k = Math.floor((x.length * col) / w),
      end = Math.floor((x.length * (col + 1)) / w);
    let local = 0;
    for (let i = k; i < end; i++) {
      sum += x[i] * x[i];
      local = Math.max(local, Math.abs(x[i]));
    }
    peak = Math.max(peak, local);
    envelope.push(local);
    spectrum(x, Math.floor((k + end) / 2));
    for (let j = 0; j < 128; j++) {
      const v = re[j] ** 2 + im[j] ** 2;
      moment += j * v;
      power += v;
    }
    for (let row = 0; row < h; row++) {
      const from = Math.floor((row * 128) / h),
        to = Math.max(from + 1, Math.floor(((row + 1) * 128) / h));
      let e = 0;
      for (let j = from; j < to; j++) e += re[j] ** 2 + im[j] ** 2;
      const v = Math.min(1, Math.max(0, (10 * Math.log10(1e-11 + e / (4096 * (to - from))) + 90) / 68));
      const o = (col + (h - row - 1) * w) * 4;
      pixels.data[o] = 10 + 245 * v ** 1.75;
      pixels.data[o + 1] = 35 + 192 * v;
      pixels.data[o + 2] = 34 + 125 * Math.sin(v * 2.66);
      pixels.data[o + 3] = 255;
    }
  }
  g.fillStyle = '#0a2322';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.putImageData(pixels, left, top);
  if (!big) return;
  g.fillStyle = '#c2d5c6';
  g.font = '15px system-ui';
  const rate = buffer.sampleRate;
  for (let i = 0; i <= 4; i++) g.fillText(+((rate * i) / 8000).toFixed(1) + ' kHz', 4, top + h * (1 - i / 4) + 4);
  for (let i = 0; i <= 5; i++)
    g.fillText(((i * buffer.duration) / 5).toFixed(2) + 's', left + ((w - 39) * i) / 5, h + top + 22);
  g.strokeStyle = '#ffdc70';
  g.lineWidth = 1.6;
  g.beginPath();
  envelope.forEach((v, i) => g.lineTo(left + i, top + h * (1 - Math.sqrt(v / (peak || 1)))));
  g.stroke();
  return [
    buffer.duration.toFixed(2) + ' s',
    rate / 1000 + ' kHz',
    db(peak).toFixed(1) + ' dBFS peak',
    db(Math.sqrt(sum / x.length)).toFixed(1) + ' dBFS RMS',
    Math.round(((moment / (power || 1)) * rate) / 256) + ' Hz centroid',
  ].join('  ·  ');
}
