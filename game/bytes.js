// Field order and perk bits stay stable through bundling.
const flags = ['luckyLemon', 'lemonadeRow', 'lunchRush', 'morningEdition', 'localSupply', 'industrialSupply'];
const tiers = [undefined, 10, 25, 100];

export function presence(row, fields) {
  let mask = 0;
  for (let i = 0; i < fields.length; i++) if (row[fields[i]]) mask |= 1 << i;
  return mask;
}

export function packPerks(perks) {
  return tiers.indexOf(perks.legendary) | (presence(perks, flags) << 2);
}

export function unpackPerks(mask) {
  const perks = {};
  if (mask & 3) perks.legendary = tiers[mask & 3];
  for (let i = 0; i < flags.length; i++) if (mask & (4 << i)) perks[flags[i]] = true;
  return perks;
}

export function invalid(part = 'village data') {
  throw Error('Invalid ' + part);
}

// Join ordinary byte arrays and typed views without spreading the journal tail.
export function joinBytes(head, body, tail, padding = 0) {
  const end = head.length + body.length;
  const bytes = new Uint8Array(end + (tail?.length || 0) + padding);
  bytes.set(head);
  bytes.set(body, head.length);
  if (tail) bytes.set(tail, end);
  return bytes;
}

export function put(bytes, n) {
  if (!Number.isSafeInteger(n) || n < 0) invalid();
  while (n >= 128) {
    bytes.push(128 + (n & 127));
    n = Math.floor(n / 128);
  }
  bytes.push(n);
}

function hexBytes(bytes, hex) {
  const data = Uint8Array.fromHex?.(hex);
  if (data) for (let i = 0; i < data.length; i++) bytes.push(data[i]);
  else for (let i = 0; i < hex.length; i += 2) bytes.push(parseInt(hex.slice(i, i + 2), 16));
}

// Zero announces a full byte string for balances beyond safe integers.
export function putBig(bytes, n) {
  if (n < 0n) invalid();
  if (n < 9007199254740991n) return put(bytes, Number(n) + 1);
  let hex = n.toString(16);
  if (hex.length % 2) hex = '0' + hex;
  bytes.push(0);
  put(bytes, hex.length / 2);
  hexBytes(bytes, hex);
}

export function putText(bytes, s) {
  put(bytes, s.length);
  for (let i = 0; i < s.length; i++) put(bytes, s.charCodeAt(i));
}

export function putId(bytes, id) {
  hexBytes(bytes, id.replaceAll('-', ''));
}

export function reader(bytes, start = 0, numeric = false) {
  const byte = () => next.pos < bytes.length ? bytes[next.pos++] : invalid();
  function next() {
    let n = 0;
    for (let scale = 1; scale <= 2 ** 49; scale *= 128) {
      const b = byte();
      n += (b & 127) * scale;
      if (b < 128 && Number.isSafeInteger(n)) return n;
    }
    invalid();
  }
  next.bytes = bytes;
  next.pos = start;
  next.byte = byte;
  if (numeric) return next;
  const hex = size => {
    if (size > bytes.length - next.pos) invalid();
    if (bytes.toHex) {
      const start = next.pos;
      next.pos += size;
      return bytes.subarray(start, next.pos).toHex();
    }
    let s = '';
    while (size--) s += byte().toString(16).padStart(2, '0');
    return s;
  };
  next.big = () => {
    const n = next();
    return n ? BigInt(n - 1) : BigInt('0x' + hex(next()));
  };
  next.text = () => {
    let s = '';
    for (let n = next(); n; n--) s += String.fromCharCode(next());
    return s;
  };
  next.id = () => {
    const s = hex(16);
    return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
  };
  return next;
}

// Modes 1–16 repeat a pattern (0 prefixes a partial run), 17–80 use a
// dictionary, 81 stores gaps. Larger modes store offsets with exceptions.
// Finish the range histogram before recursing on any column.
const bins = new Uint16Array(17), top = new Uint16Array(17);
export function packColumn(out, values, start = 0) {
  const end = values.length, count = end - start;
  if (count < 4) {
    for (let i = start; i < end; i++) put(out, values[i]);
    return;
  }
  for (let n = 1; n <= 16 && n * 2 <= count; n++) {
    let stop = start + n;
    while (stop < end && values[stop] === values[stop - n]) stop++;
    if (stop < end) {
      const run = stop - start;
      if (run < 16 || run < 3 * n) continue;
      out.push(0);
      put(out, run);
    }
    out.push(n);
    for (let i = 0; i < n; i++) put(out, values[start + i]);
    if (stop < end) packColumn(out, values, stop);
    return;
  }
  let min = Infinity, max = -Infinity;
  const palette = new Map();
  for (let i = start; i < end; i++) {
    const n = values[i];
    if (palette.size <= 64) palette.set(n, (palette.get(n) || 0) + 1);
    min = Math.min(min, n);
    max = Math.max(max, n);
  }
  bins.fill(0);
  top.fill(0);
  for (let i = start; i < end; i++) {
    const d = values[i] - min;
    if (d < 65535) {
      const k = 32 - Math.clz32(d + 1);
      bins[k]++;
      top[k] = Math.max(top[k], d);
    }
  }
  // Charge 16 bits per exception, so one overnight pause need not widen every interval.
  let high = 0, cost = Infinity, left = count;
  for (let k = 1; k <= 16; k++) if (bins[k]) {
    left -= bins[k];
    const size = Math.log2(top[k] + 1 + (left > 0)) * count + left * 16;
    if (size < cost) {
      cost = size;
      high = top[k];
    }
  }
  const dict = palette.size <= 64 && Math.log2(palette.size) * count + 12 * palette.size < cost;
  const overflow = !dict && high < max - min;
  const limit = dict ? palette.size - 1 : high + overflow;
  const width = 32 - Math.clz32(limit), short = (1 << width) - limit - 1;
  if (dict) {
    const keys = [...palette.keys()].sort((a, b) => palette.get(b) - palette.get(a));
    // Save the gaps between exceptions when most fields agree.
    const common = keys[0], other = count - palette.get(common);
    if (count >= 24 && other * 5 <= count) {
      out.push(81);
      put(out, common);
      put(out, other);
      const gaps = [], changes = [];
      let at = start;
      for (let i = start; i < end; i++) if (values[i] !== common) {
        changes.push(values[i]);
        gaps.push(i - at);
        at = i + 1;
      }
      packColumn(out, gaps);
      return packColumn(out, changes);
    }
    // Reserve short codes for frequent values.
    out.push(16 + palette.size);
    let code = 0;
    for (const group of [keys.splice(0, short), keys])
      group.sort((a, b) => a - b).forEach((key, i) => {
        palette.set(key, code++);
        put(out, key - (group[i - 1] || 0));
      });
  } else {
    put(out, 81 + 2 * limit + overflow);
    put(out, min);
  }
  let word = 0, bits = 0;
  for (let i = start; i < end; i++) {
    const n = values[i];
    const code = dict ? palette.get(n) : Math.min(n - min, limit);
    const size = width - (code < short);
    word = (word << size) | (code < short ? code : code + short);
    bits += size;
    while (bits >= 8) out.push((word >>> (bits -= 8)) & 255);
  }
  if (bits) out.push((word << (8 - bits)) & 255);
  if (overflow) for (let i = start; i < end; i++) if (values[i] - min > high) put(out, values[i]);
}

export function unpackColumn(read, count, values) {
  if (!values) {
    const column = [];
    unpackColumn(read, count, column);
    return column;
  }
  if (!count) return;
  const start = values.length;
  let mode = count < 4 ? count : read(), run = count;
  if (!mode) {
    run = read();
    mode = read();
    if (run < 16 || run >= count || mode > 16) invalid();
  }
  if (!mode || mode === 82 || mode >= 81 + 2 * 65536) invalid();
  const end = start + run;
  values.length = end;
  if (mode <= 16) {
    if (mode === 1) values.fill(read(), start);
    else for (let i = start; i < end; i++) values[i] = i < start + mode ? read() : values[i - mode];
    if (run < count) unpackColumn(read, count - run, values);
    return;
  }
  if (mode === 81) {
    const common = read(), other = read();
    if (!other || other * 5 > count) invalid();
    const gaps = unpackColumn(read, other), changes = unpackColumn(read, other);
    values.fill(common, start);
    let at = start;
    for (let i = 0; i < other; i++) {
      at += gaps[i];
      if (at >= end) invalid();
      values[at++] = changes[i];
    }
    return;
  }
  const base = mode - 81, min = base >= 0 ? read() : 0;
  const limit = base >= 0 ? base >> 1 : mode - 17;
  const width = 32 - Math.clz32(limit), mask = (1 << width) - 1, short = mask - limit;
  const palette = base < 0 ? [] : null;
  if (palette)
    for (let i = 0; i <= limit; i++) palette.push(read() + (i === short ? 0 : palette[i - 1] || 0));
  // Peek up to 16 bits. A short code leaves one bit for the next value.
  const data = read.bytes;
  let bits = 0, word = 0, p = read.pos;
  for (let i = start; i < end; i++) {
    if (bits < width) {
      word = (word << 16) | (data[p] << 8) | data[p + 1];
      p += 2;
      bits += 16;
    }
    const code = (word >>> (bits - width)) & mask;
    bits -= width - (code < short * 2);
    const n = code < short * 2 ? code >>> 1 : code - short;
    values[i] = palette ? palette[n] : min + n;
  }
  read.pos = p - (bits >>> 3);
  if (read.pos > data.length) invalid();
  if (base > 0 && (base & 1))
    for (let i = start; i < end; i++) if (values[i] === min + limit) values[i] = read();
}
