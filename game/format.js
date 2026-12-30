// Short scale. Index n starts at 10^(3n + 3), with zero reserved for plain dollars.
const simple = ['n', 'm', 'b', 'tr', 'quadr', 'quint', 'sext', 'sept', 'oct', 'non'];
const ones = ['', 'un', 'duo', 'tre', 'quattuor', 'quin', 'sex', 'sept', 'octo', 'novem'];
const tens = [
  '',
  'deci',
  'viginti',
  'triginta',
  'quadraginta',
  'quinquaginta',
  'sexaginta',
  'septuaginta',
  'octoginta',
  'nonaginta',
];
const hundreds = [
  '',
  'centi',
  'ducenti',
  'trecenti',
  'quadringenti',
  'quingenti',
  'sescenti',
  'septingenti',
  'octingenti',
  'nongenti',
];

function stem(group) {
  if (group < 10) return simple[group];
  const t = Math.floor(group / 10) % 10;
  let prefix = ones[group % 10];
  if (prefix === 'sept' && t >= 1 && t <= 3) prefix = 'septen';
  // Tresvigintillion and trescentillion. Trecentillion alone denotes index 300.
  if (group % 100 === 23 || group === 103) prefix = 'tres';
  return (prefix + tens[t] + hundreds[Math.floor(group / 100)]).slice(0, -1);
}

export function denomination(index) {
  if (!Number.isSafeInteger(index) || index < 1) return '';
  // Beyond 999, join groups of three digits using the Conway–Wechsler convention.
  let name = stem(index % 1000) + 'illion';
  while (index >= 1000) {
    index = Math.floor(index / 1000);
    name = stem(index % 1000) + 'illi' + name;
  }
  return name[0].toUpperCase() + name.slice(1);
}

const short = ['', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No'];
const shortOnes = ['', 'U', 'D', ...short.slice(3)];
const shortTens = ['', 'Dc', 'Vg', 'Tg', 'Qag', 'Qg', 'Sxg', 'Spg', 'Og', 'Ng'];
const shortHundreds = ['', 'Ce', 'DuC', 'TrC', 'QaC', 'QiC', 'SxC', 'SpC', 'OcC', 'NoC'];
function abbreviation(index) {
  // Keep every denomination distinct, even on the compact cost buttons.
  if (index >= 1000) return abbreviation(Math.floor(index / 1000)) + '·' + abbreviation(index % 1000);
  if (!index) return 'Ni';
  if (index <= 9) return short[index];
  return (
    shortOnes[index % 10] + shortTens[Math.floor(index / 10) % 10] + shortHundreds[Math.floor(index / 100)]
  );
}

function parts(input, compact) {
  const negative = input < 0 || Object.is(input, -0);
  const prefix = negative ? '$-' : '$';
  const n = negative ? -input : input;
  if (n < 1e6) {
    const rounded = Math.min(999999.9, Math.round(Number(n) * 10) / 10);
    const plain = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return { value: prefix + plain, name: '', index: 0 };
  }

  // Slice the actual digits. Converting a BigInt to Number, taking a logarithm,
  // or rounding 999.9999 up would announce a milestone before it was earned.
  let digits = typeof n === 'bigint' ? String(n) : String(Math.trunc(n));
  let exponent = digits.length - 1;
  if (digits.includes('e')) {
    const [mantissa, power] = digits.split('e');
    exponent = Number(power);
    digits = mantissa.replace('.', '').padEnd(6, '0');
  }
  const index = Math.floor(exponent / 3) - 1;
  const point = (exponent % 3) + 1;
  const value = prefix + digits.slice(0, point) + '.' + digits.slice(point, point + 3);
  if (compact) return { value: value + abbreviation(index), name: '', index };
  return { value, name: denomination(index), index };
}

export const moneyParts = (value) => parts(value, false);
export const compactCash = (value) => parts(value, true).value;
export function cash(input) {
  const { value, name } = moneyParts(input);
  return name ? value + ' ' + name : value;
}
export const amount = (value) => cash(value).slice(1);
export function rateText(rate) {
  if (typeof rate === 'number' && Math.abs(rate) < 10) return '$' + Math.round(rate * 100) / 100 + '/s';
  return cash(rate) + '/s';
}
// A fully tapered tower with Lucky Lemon has a 0.009375% chance.
export const oddsText = (chance) => Number((chance * 100).toFixed(6)) + '%';
export const escape = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
