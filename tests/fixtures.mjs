export {
  equal, deepEqual, notEqual, notDeepEqual, ok, match,
  doesNotMatch, throws, rejects, fail,
} from 'node:assert/strict';
export { test } from 'node:test';

// Constants are their own names. By default only create* returns a fresh
// handle. A test can substitute a different stub for every missing method.
export function mockGL(methods, fallback) {
  const { attrs = [], uniforms = [] } = methods;
  // Read the current link layout so tests can change it between programs.
  const program = {
    getProgramParameter(_, key) {
      if (key === 'ACTIVE_ATTRIBUTES') return attrs.length;
      if (key === 'ACTIVE_UNIFORMS') return uniforms.length;
      return key === 'LINK_STATUS';
    },
    getActiveAttrib: (_, i) => ({ name: attrs[i], type: 'FLOAT' }),
    getAttribLocation: (_, name) => attrs.indexOf(name),
    getActiveUniform: (_, i) => uniforms[i],
    getUniformLocation: (_, name) => name,
  };
  return new Proxy(methods, {
    get(target, key) {
      if (key in target) return target[key];
      if (key in program) return program[key];
      if (key.toUpperCase() === key) return key;
      if (fallback) return fallback;
      return key.startsWith('create') ? () => ({}) : () => {};
    },
  });
}

export function canvasFor(gl, size) {
  return { ...size, getContext: () => gl, addEventListener() {} };
}

// Restore the original descriptors, including lazy getters such as localStorage.
export function install(t, props) {
  for (const [key, value] of Object.entries(props)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    t.after(() => {
      if (old) Object.defineProperty(globalThis, key, old);
      else delete globalThis[key];
    });
  }
}
