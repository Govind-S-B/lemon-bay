// A comma separates control points. Keep each table rectangular.
export function knots(strings) {
  const lines = strings[0].trim().split(/\s*,\s*/);
  const rows = lines.map((s) => s.split(/\s+/).map(Number));
  if (strings.length !== 1 || lines.includes('') || rows.some((row) =>
    row.length !== rows[0].length || row.some((v) => !Number.isFinite(v) || Object.is(v, -0))))
    throw Error('Expected a rectangular table of control points');
  return rows;
}
