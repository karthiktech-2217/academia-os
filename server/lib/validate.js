import { HttpError } from './http.js';

const fail = (msg) => { throw new Error(msg); };
const tag = (fn, kind) => { fn.kind = kind; return fn; };

export const v = {
  str: ({ min = 0, max = 200 } = {}) => tag((x) => {
    if (typeof x !== 'string') fail('Must be text');
    const t = x.trim();
    if (t.length < min) fail(min === 1 ? 'Required' : `Must be at least ${min} characters`);
    if (t.length > max) fail(`Must be at most ${max} characters`);
    return t;
  }, 'str'),
  num: ({ min = -Infinity, max = Infinity, int = false } = {}) => tag((x) => {
    if (typeof x !== 'number' || !Number.isFinite(x)) fail('Must be a number');
    if (int && !Number.isInteger(x)) fail('Must be a whole number');
    if (x < min || x > max) fail(`Must be between ${min} and ${max}`);
    return x;
  }, 'num'),
  oneOf: (list) => tag((x) => {
    if (!list.includes(x)) fail(`Must be one of: ${list.map((i) => i || '(empty)').join(', ')}`);
    return x;
  }, 'enum'),
  bool: () => tag((x) => {
    if (typeof x !== 'boolean') fail('Must be true or false');
    return x;
  }, 'bool'),
  date: () => tag((x) => {
    if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x)) fail('Must be a date (YYYY-MM-DD)');
    const d = new Date(`${x}T00:00:00Z`);
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== x) fail('Not a valid calendar date');
    return x;
  }, 'date'),
  datetime: () => tag((x) => {
    if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(x)) fail('Must be a date and time');
    if (Number.isNaN(new Date(x).getTime())) fail('Not a valid date and time');
    return x.length === 16 ? `${x}:00` : x;
  }, 'datetime'),
  time: () => tag((x) => {
    if (typeof x !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(x)) fail('Must be a time (HH:MM)');
    return x;
  }, 'time'),
  color: () => tag((x) => {
    if (typeof x !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(x)) fail('Must be a hex colour like #8b5cf6');
    return x.toLowerCase();
  }, 'color'),
  nullable: (inner) => tag((x) => (x === null ? null : inner(x)), inner.kind),
};

/** Marks a field as optional with a default (used on create; skipped on partial updates). */
export const opt = (validator, def) => ({ validator, optional: true, def });

/**
 * shape: { key: validator | opt(validator, default) }
 * Unknown keys are ignored. Throws HttpError(400) with per-field messages.
 */
export function parse(body, shape, { partial = false } = {}) {
  const out = {};
  const errors = {};
  for (const [key, spec] of Object.entries(shape)) {
    const validator = typeof spec === 'function' ? spec : spec.validator;
    const optional = typeof spec === 'function' ? false : spec.optional;
    const value = body[key];
    if (value === undefined) {
      if (partial) continue;
      if (optional) { out[key] = spec.def; continue; }
      errors[key] = 'Required';
      continue;
    }
    try { out[key] = validator(value); } catch (e) { errors[key] = e.message; }
  }
  if (Object.keys(errors).length) throw new HttpError(400, 'Validation failed', errors);
  return out;
}
