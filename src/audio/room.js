// A three-tap room shared by the instruments, with delays in samples.
export function room(x, a, b, c, i, j, k) {
  for (let n = i; n < x.length; n++) x[n] += a * x[n - i] - b * (x[n - j] || 0) + c * (x[n - k] || 0);
}
