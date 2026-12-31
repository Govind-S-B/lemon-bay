// These tables are frozen at build time. Titles and notation stay in source.
import { phrases, parse } from './score.js';
export const lines = phrases.map((p) => parse(p[3]).flat());
export const routes = phrases.map((p) => p[2]);
export const quiet = phrases.flatMap((p, i) => (['Quiet', 'Rest', 'Bridge'].includes(p[1]) ? [i] : []));

export const preferred = { 5: 6, 7: 8, 9: 10, 11: 12, 13: 14, 15: 16, 19: 20, 23: 24 };
