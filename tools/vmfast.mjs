// Code run in a Node vm context looks every global up through the context's interceptor: Math.floor, new Uint16Array, Map … each cost
// a slow lookup, and the world generator ran 10 to 25 times slower in the tests than in a browser worker (Terr.nat 35 µs instead of 1.4 µs).
// RULE: every script given to vm.runInContext starts with VM_FAST, which binds the builtins as lexical names of the script once.
// (Infinity and NaN cannot be: a script may not declare a name the global object holds as fixed.) Only builtins are bound here: stubs a test puts on the context (Lib, Life, …) stay globals, so tests can still replace them.
export const VM_FAST = 'const { Math, Number, Object, Array, Map, Set, WeakMap, JSON, String, Symbol, Float32Array, Float64Array, Int8Array, Int16Array, Int32Array, Uint8Array, Uint8ClampedArray, Uint16Array, Uint32Array, ArrayBuffer, DataView, isFinite, isNaN, parseInt, parseFloat, Error, TypeError, RangeError, Promise, Reflect, Date, RegExp } = globalThis;\n';
