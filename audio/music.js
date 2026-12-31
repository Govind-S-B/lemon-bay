// These tables are frozen at build time. Titles and notation stay in the editor.
import { phrases, parse } from './score.js';
export const lines = phrases.map((p) => parse(p[3]).flat());
export const routes = phrases.map((p) => p[2]);
export const quiet = phrases.flatMap((p, i) => (['Quiet', 'Rest', 'Bridge'].includes(p[1]) ? [i] : []));
