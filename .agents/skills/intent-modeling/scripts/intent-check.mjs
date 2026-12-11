#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const HELP = [
  'Usage:',
  '  node intent-check.mjs check <file> [--today YYYY-MM-DD] [--stale-days 180] [--budget 60]',
  '  node intent-check.mjs query <file> <id-or-keyword> [more terms...]',
  '  node intent-check.mjs trace <file> <ref> [more refs...]',
  '  node intent-check.mjs --help',
  'Common options: --root <project dir> (default: current directory) resolves code locations;',
  '  --registry <file> (default: registry.md beside the INTENT file, if present) resolves R- IDs.',
  '',
  'Read-only tools for an INTENT JSON file (see references/intent-format.md).',
  'check: validates structure and references. TSV output lines:',
  '  error\\t<where>\\t<message>',
  '  warning\\t<where>\\t<message>',
  '  ok\\t<n> active entries, <r> retired, <e> errors, <w> warnings',
  '  Exit codes: 1 when >= 1 error, else 0 (warnings never fail).',
  'query: prints one JSON object with the subgraph around the matching entries',
  '  (ids equal to a term, or meanings containing a term, case-insensitive),',
  '  plus all exclusions and all retired entries, and "paths": labeled up (why), sideways (limits) and',
  '  down (dependents, assumptions, obstacles, derived rules) paths from the matches. Exit 1 on an unreadable file.',
  'trace: follows derivedFrom links of constraints and registry entries. A ref is an INTENT ID,',
  '  an R- ID or a code location (path or path#symbol). TSV output lines:',
  '  upstream\t<ref>\t<origin, or the ref it derives from>   (toward the root rule)',
  '  derived\t<id>\t<chain from the traced ref>              (every rule that depends on it)',
  '  ok\t<n> upstream, <m> derived',
].join('\n');

let parsed;
try {
  parsed = parseArgs({
    allowPositionals: true,
    options: {
      today: { type: 'string' },
      'stale-days': { type: 'string', default: '180' },
      budget: { type: 'string', default: '60' },
      root: { type: 'string' },
      registry: { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
} catch (error) {
  console.error(error.message);
  process.exit(2);
}
const { values, positionals } = parsed;
if (values.help) {
  console.log(HELP);
  process.exit(0);
}
const [command, file, ...terms] = positionals;
if (!['check', 'query', 'trace'].includes(command) || !file || (command !== 'check' && terms.length === 0)) {
  console.error(HELP);
  process.exit(2);
}

const ARRAYS = [
  'sources',
  'actors',
  'problems',
  'intents',
  'assumptions',
  'constraints',
  'exclusions',
  'tradeoffs',
  'obstacles',
  'retired',
];
const ACTIVE_ARRAYS = ARRAYS.filter((name) => name !== 'sources' && name !== 'retired');
const TOP_REQUIRED = ['id', 'title', 'updated', 'sources', 'intents'];

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isText = (value) => typeof value === 'string' && value.trim().length > 0;
const isDate = (text) =>
  typeof text === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(text) &&
  !Number.isNaN(Date.parse(text)) &&
  new Date(text).toISOString().startsWith(text);
const list = (doc, name) => (Array.isArray(doc?.[name]) ? doc[name].filter(isObject) : []);

// A derivedFrom ref is a registry entry (R-0001), a code location (path or path#symbol) or an INTENT ID.
const REGISTRY_ID = /^R-\d{4,}$/;
const refKind = (ref) => (REGISTRY_ID.test(ref) ? 'registry' : /[/.#]/.test(ref) ? 'code' : 'id');
const codePath = (ref) => ref.split('#')[0];
const ORIGIN_KINDS = ['component', 'external', 'decision'];

// Reads homeostat's registry.md, if present: active entries with their derivedFrom refs, and removed IDs.
function loadRegistry() {
  const path = values.registry ?? join(dirname(file), 'registry.md');
  if (!existsSync(path)) {
    if (values.registry) {
      console.log(`error\t${path}\tcannot read registry`);
      process.exit(1);
    }
    return null;
  }
  const active = new Map();
  const removed = new Set();
  let current = null;
  let inRemoved = false;
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const heading = line.match(/^## (.*)$/);
    if (heading) {
      inRemoved = /^Removed\b/.test(heading[1]);
      const id = heading[1].match(/^(R-\d{4,}):/);
      current = id && !inRemoved ? { id: id[1], derivedFrom: [] } : null;
      if (current) active.set(current.id, current);
      continue;
    }
    if (inRemoved) {
      const tomb = line.match(/^- (R-\d{4,})\b/);
      if (tomb) removed.add(tomb[1]);
      continue;
    }
    const derived = current && line.match(/^- Derived from:\s*(.*)$/);
    if (derived) {
      current.derivedFrom = derived[1]
        .replaceAll('`', '')
        .split(/[,;]\s*/)
        .map((item) => item.trim())
        .filter((item) => item && item !== 'none');
    }
  }
  return { path, active, removed };
}

function load() {
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error) {
    console.log(`error\t${file}\tcannot read file: ${error.message}`);
    process.exit(1);
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    console.log(`error\t${file}\tinvalid JSON: ${error.message}`);
    process.exit(1);
  }
}

// Ids an entry refers to, excluding basis (used by query to find related intents).
function refsOf(entry) {
  const refs = [];
  const add = (value) => {
    for (const item of Array.isArray(value) ? value : [value]) if (typeof item === 'string') refs.push(item);
  };
  add(entry.actor);
  add(entry.addresses);
  add(entry.assumptions);
  add(entry.appliesTo);
  add(entry.between);
  add(entry.obstructs);
  add(entry.resolvedBy);
  add(entry.precedence?.first);
  if (Array.isArray(entry.contributesTo)) {
    for (const link of entry.contributesTo) {
      if (isObject(link)) {
        add(link.intent);
        add(link.assumptions);
      }
    }
  }
  return refs;
}

function runCheck() {
  const doc = load();
  const out = [];
  const err = (where, message) => out.push(['error', where, message]);
  const warn = (where, message) => out.push(['warning', where, message]);
  const today = values.today ?? new Date().toLocaleDateString('en-CA');
  const staleDays = Number(values['stale-days']);
  const budget = Number(values.budget);
  if (!isDate(today) || !Number.isFinite(staleDays) || !Number.isFinite(budget)) {
    console.error('Invalid --today, --stale-days or --budget.');
    process.exit(2);
  }

  const finish = (active, retired) => {
    const errors = out.filter((line) => line[0] === 'error').length;
    const warnings = out.length - errors;
    for (const line of out) console.log(line.join('\t'));
    console.log(`ok\t${active} active entries, ${retired} retired, ${errors} errors, ${warnings} warnings`);
    process.exit(errors > 0 ? 1 : 0);
  };

  if (!isObject(doc)) {
    err('file', 'the top level must be a JSON object');
    finish(0, 0);
  }
  for (const key of Object.keys(doc)) {
    if (!['id', 'title', 'updated', ...ARRAYS].includes(key)) err('file', `unknown top-level key "${key}"`);
  }
  for (const key of TOP_REQUIRED) {
    if (!(key in doc)) err('file', `missing required top-level field "${key}"`);
  }
  for (const key of ['id', 'title']) {
    if (key in doc && !isText(doc[key])) err('file', `"${key}" must be a non-empty string`);
  }
  if ('updated' in doc && !isDate(doc.updated)) err('file', '"updated" must be a date in YYYY-MM-DD form');

  // Index every id, and record the shape problems of the arrays.
  const index = new Map();
  const where = (name, entry, i) => `${name}/${isText(entry?.id) ? entry.id : `#${i}`}`;
  for (const name of ARRAYS) {
    if (!(name in doc)) continue;
    if (!Array.isArray(doc[name])) {
      err(name, 'must be an array');
      continue;
    }
    if (doc[name].length === 0) err(name, 'array is empty; omit it or add entries');
    doc[name].forEach((entry, i) => {
      if (!isObject(entry)) {
        err(`${name}/#${i}`, 'entry must be an object');
        return;
      }
      if (!isText(entry.id)) return;
      if (index.has(entry.id)) {
        err(where(name, entry, i), `duplicate ID "${entry.id}" (also in ${index.get(entry.id).array})`);
        return;
      }
      index.set(entry.id, { array: name, entry });
    });
  }

  const used = new Set();
  const ref = (at, id, allowed, label) => {
    if (!isText(id)) {
      err(at, `${label} must hold non-empty ID strings`);
      return;
    }
    const target = index.get(id);
    if (!target) {
      err(at, `${label} "${id}" does not exist`);
      return;
    }
    used.add(id);
    if (target.array === 'retired') {
      err(at, `${label} refers to retired ID "${id}"; remove or replace the link`);
      return;
    }
    if (!allowed.includes(target.array)) {
      err(at, `${label} "${id}" is in ${target.array}, expected ${allowed.join(' or ')}`);
    }
  };
  const idList = (at, value, allowed, label, { min = 1, max = Infinity } = {}) => {
    if (!Array.isArray(value)) {
      err(at, `${label} must be an array`);
      return;
    }
    if (value.length < min || value.length > max) {
      err(at, `${label} must hold ${min === max ? min : `${min} to ${max}`} ID${max === 1 ? '' : 's'}`);
    }
    for (const id of value) ref(at, id, allowed, label);
  };
  const fields = (at, entry, required, optional) => {
    for (const key of required) if (!(key in entry)) err(at, `missing required field "${key}"`);
    for (const key of Object.keys(entry)) {
      if (!required.includes(key) && !optional.includes(key)) err(at, `unknown field "${key}"`);
    }
  };
  const text = (at, entry, key) => {
    if (key in entry && !isText(entry[key])) err(at, `"${key}" must be a non-empty string`);
  };
  const oneOf = (at, entry, key, values_) => {
    if (key in entry && !values_.includes(entry[key])) err(at, `"${key}" must be one of ${values_.join(', ')}`);
  };
  const status = (at, entry) => {
    if (!('status' in entry)) return;
    if (entry.status === 'proposed') err(at, 'status "proposed" is allowed only in drafts, not in a saved file');
    else oneOf(at, entry, 'status', ['stated', 'endorsed']);
  };
  const basis = (at, entry) => {
    if ('basis' in entry) idList(at, entry.basis, ['sources'], 'basis');
  };
  const boundaries = (at, value) => {
    if (!isObject(value)) {
      err(at, '"boundaries" must be an object');
      return;
    }
    const keys = Object.keys(value);
    if (keys.length === 0) err(at, '"boundaries" must have "allows" or "rejects"');
    for (const key of keys) {
      if (key !== 'allows' && key !== 'rejects') {
        err(at, `unknown boundaries key "${key}"`);
        continue;
      }
      const items = value[key];
      if (!Array.isArray(items) || items.length !== 1 || !isText(items[0])) {
        err(at, `boundaries.${key} must be an array of exactly one non-empty example`);
      }
    }
  };
  const signal = (at, value, kind) => {
    if (!isObject(value)) {
      err(at, '"signal" must be an object');
      return;
    }
    fields(`${at}.signal`, value, ['observe', 'method'], ['threshold']);
    for (const key of ['observe', 'method', 'threshold']) text(`${at}.signal`, value, key);
    if ('threshold' in value && kind === 'quality') err(at, 'a quality intent has no threshold');
  };

  const registry = loadRegistry();
  const root = resolve(values.root ?? '.');
  const derivation = (at, entry) => {
    const hasOrigin = 'origin' in entry;
    const hasDerived = 'derivedFrom' in entry;
    if (hasOrigin === hasDerived) {
      err(
        at,
        'a constraint takes exactly one of "origin" (a root rule) or "derivedFrom" (a rule that follows from another)',
      );
    }
    if (hasOrigin) {
      const origin = entry.origin;
      if (!isObject(origin)) err(at, '"origin" must be an object');
      else {
        fields(`${at}.origin`, origin, ['kind'], ['name']);
        oneOf(`${at}.origin`, origin, 'kind', ORIGIN_KINDS);
        text(`${at}.origin`, origin, 'name');
        if (origin.kind !== 'decision' && !('name' in origin)) {
          err(`${at}.origin`, `an origin of kind ${origin.kind} needs a "name"`);
        }
      }
    }
    if (!hasDerived) return;
    const refs = entry.derivedFrom;
    if (!Array.isArray(refs) || refs.length === 0 || !refs.every(isText)) {
      err(at, '"derivedFrom" must be a non-empty array of non-empty strings');
      return;
    }
    for (const item of refs) {
      if (item === entry.id) err(at, 'derivedFrom links to itself');
      else if (refKind(item) === 'registry') {
        if (!registry) continue;
        if (registry.removed.has(item)) warn(at, `derives from removed registry entry "${item}"; review this rule`);
        else if (!registry.active.has(item)) err(at, `derivedFrom "${item}" is not in ${registry.path}`);
      } else if (refKind(item) === 'code') {
        if (!existsSync(resolve(root, codePath(item)))) {
          warn(at, `derives from "${item}", but ${codePath(item)} does not exist under ${root}`);
        }
      } else {
        const target = index.get(item);
        if (!target) err(at, `derivedFrom "${item}" does not exist`);
        else if (target.array === 'retired') {
          used.add(item);
          warn(at, `derives from retired "${item}"; review this rule against what replaced it`);
        } else if (!['constraints', 'intents'].includes(target.array)) {
          err(at, `derivedFrom "${item}" is in ${target.array}, expected constraints or intents`);
        } else used.add(item);
      }
    }
  };

  const COMMON_REQ = ['id', 'meaning', 'status', 'basis'];
  const COMMON_OPT = ['reviewed'];
  const SPEC = {
    actors: { req: [], opt: [] },
    problems: { req: ['actor'], opt: [] },
    intents: {
      req: ['kind', 'state'],
      opt: ['actor', 'addresses', 'contributesTo', 'assumptions', 'signal', 'boundaries'],
    },
    assumptions: { req: ['state'], opt: ['evidence'] },
    constraints: { req: [], opt: ['origin', 'derivedFrom', 'appliesTo', 'reason', 'boundaries', 'predicate'] },
    exclusions: { req: ['reason'], opt: ['requests'] },
    tradeoffs: { req: ['between'], opt: ['precedence'] },
    obstacles: { req: ['obstructs', 'state'], opt: ['resolvedBy'] },
  };

  // sources
  for (const [i, entry] of (Array.isArray(doc.sources) ? doc.sources : []).entries()) {
    if (!isObject(entry)) continue;
    const at = where('sources', entry, i);
    const textKey = entry.kind === 'user' ? 'quote' : 'summary';
    const other = entry.kind === 'user' ? 'summary' : 'quote';
    fields(at, entry, ['id', 'date', 'kind', textKey], ['translatedFrom']);
    if (entry.kind !== undefined && !['user', 'general-agreement', 'agent-proposal'].includes(entry.kind)) {
      err(at, '"kind" must be one of user, general-agreement, agent-proposal');
    }
    if (other in entry) err(at, `a source of kind ${entry.kind} uses "${textKey}", not "${other}"`);
    for (const key of ['id', 'quote', 'summary', 'translatedFrom']) text(at, entry, key);
    if ('date' in entry && !isDate(entry.date)) err(at, '"date" must be a date in YYYY-MM-DD form');
  }

  // actors, problems, intents, assumptions, constraints, exclusions, tradeoffs, obstacles
  for (const name of ACTIVE_ARRAYS) {
    for (const [i, entry] of (Array.isArray(doc[name]) ? doc[name] : []).entries()) {
      if (!isObject(entry)) continue;
      const at = where(name, entry, i);
      const spec = SPEC[name];
      fields(at, entry, [...COMMON_REQ, ...spec.req], [...COMMON_OPT, ...spec.opt]);
      for (const key of ['id', 'meaning', 'reason', 'evidence', 'predicate']) text(at, entry, key);
      status(at, entry);
      basis(at, entry);
      if ('reviewed' in entry && !isDate(entry.reviewed)) err(at, '"reviewed" must be a date in YYYY-MM-DD form');
      if ('boundaries' in entry) boundaries(at, entry.boundaries);

      if (name === 'problems' && 'actor' in entry) ref(at, entry.actor, ['actors'], 'actor');
      if (name === 'intents') {
        oneOf(at, entry, 'kind', ['goal', 'quality']);
        oneOf(at, entry, 'state', ['active', 'achieved']);
        if ('actor' in entry) ref(at, entry.actor, ['actors'], 'actor');
        if ('addresses' in entry) idList(at, entry.addresses, ['problems'], 'addresses');
        if ('assumptions' in entry) idList(at, entry.assumptions, ['assumptions'], 'assumptions');
        if ('signal' in entry) signal(at, entry.signal, entry.kind);
        if ('contributesTo' in entry) {
          if (!Array.isArray(entry.contributesTo) || entry.contributesTo.length === 0) {
            err(at, '"contributesTo" must be a non-empty array');
          } else {
            for (const link of entry.contributesTo) {
              if (!isObject(link)) {
                err(at, 'each contributesTo link must be an object');
                continue;
              }
              fields(`${at}.contributesTo`, link, ['intent', 'status', 'basis'], ['assumptions']);
              status(`${at}.contributesTo`, link);
              basis(`${at}.contributesTo`, link);
              if ('intent' in link) {
                ref(at, link.intent, ['intents'], 'contributesTo.intent');
                if (link.intent === entry.id) err(at, 'contributesTo links to itself');
              }
              if ('assumptions' in link) idList(at, link.assumptions, ['assumptions'], 'contributesTo.assumptions');
            }
          }
        }
      }
      if (name === 'assumptions') oneOf(at, entry, 'state', ['untested', 'holds', 'broken']);
      if (name === 'constraints') {
        if ('appliesTo' in entry) idList(at, entry.appliesTo, ['intents'], 'appliesTo');
        derivation(at, entry);
      }
      if (name === 'exclusions' && 'requests' in entry) {
        if (!Array.isArray(entry.requests) || entry.requests.length === 0 || !entry.requests.every(isText)) {
          err(at, '"requests" must be a non-empty array of non-empty strings');
        }
      }
      if (name === 'tradeoffs') {
        if ('between' in entry) {
          idList(at, entry.between, ['intents'], 'between', { min: 2, max: 2 });
          if (Array.isArray(entry.between) && new Set(entry.between).size !== entry.between.length) {
            err(at, '"between" must name two distinct intents');
          }
        }
        if ('precedence' in entry) {
          const p = entry.precedence;
          if (!isObject(p)) err(at, '"precedence" must be an object');
          else {
            fields(`${at}.precedence`, p, ['first', 'reason'], []);
            text(`${at}.precedence`, p, 'reason');
            if ('first' in p) {
              ref(at, p.first, ['intents'], 'precedence.first');
              if (Array.isArray(entry.between) && !entry.between.includes(p.first)) {
                err(at, `precedence.first "${p.first}" must be one of the "between" IDs`);
              }
            }
          }
        }
      }
      if (name === 'obstacles') {
        oneOf(at, entry, 'state', ['open', 'resolved']);
        if ('obstructs' in entry) idList(at, entry.obstructs, ['intents'], 'obstructs');
        if ('resolvedBy' in entry) idList(at, entry.resolvedBy, ['intents', 'constraints'], 'resolvedBy');
      }
    }
  }

  // retired
  for (const [i, entry] of (Array.isArray(doc.retired) ? doc.retired : []).entries()) {
    if (!isObject(entry)) continue;
    const at = where('retired', entry, i);
    fields(at, entry, ['id', 'meaning', 'reason', 'basis'], ['replacedBy', 'consider']);
    for (const key of ['id', 'meaning', 'reason']) text(at, entry, key);
    basis(at, entry);
    const hasOne = 'replacedBy' in entry;
    const hasMany = 'consider' in entry;
    if (hasOne && hasMany) err(at, 'takes at most one of "replacedBy" or "consider"');
    if (hasOne) ref(at, entry.replacedBy, ACTIVE_ARRAYS, 'replacedBy');
    if (hasMany) idList(at, entry.consider, ACTIVE_ARRAYS, 'consider');
  }

  // contributesTo cycles
  const edges = new Map();
  for (const entry of list(doc, 'intents')) {
    if (!isText(entry.id) || !Array.isArray(entry.contributesTo)) continue;
    edges.set(
      entry.id,
      entry.contributesTo
        .filter((link) => isObject(link) && isText(link.intent) && link.intent !== entry.id)
        .map((l) => l.intent),
    );
  }
  const done = new Set();
  const walk = (id, path) => {
    if (path.includes(id)) {
      err('intents', `contributesTo cycle: ${[...path.slice(path.indexOf(id)), id].join(' -> ')}`);
      return;
    }
    if (done.has(id)) return;
    for (const next of edges.get(id) ?? []) walk(next, [...path, id]);
    done.add(id);
  };
  for (const id of edges.keys()) walk(id, []);

  // derivedFrom cycles among constraints
  const derivedEdges = new Map(
    list(doc, 'constraints')
      .filter((c) => isText(c.id) && Array.isArray(c.derivedFrom))
      .map((c) => [c.id, c.derivedFrom.filter((r) => isText(r) && r !== c.id && refKind(r) === 'id')]),
  );
  const derivedDone = new Set();
  const walkDerived = (id, path) => {
    if (path.includes(id)) {
      err('constraints', `derivedFrom cycle: ${[...path.slice(path.indexOf(id)), id].join(' -> ')}`);
      return;
    }
    if (derivedDone.has(id)) return;
    for (const next of derivedEdges.get(id) ?? []) walkDerived(next, [...path, id]);
    derivedDone.add(id);
  };
  for (const id of derivedEdges.keys()) walkDerived(id, []);

  // warnings
  const intents = list(doc, 'intents');
  for (const name of ['actors', 'problems', 'assumptions', 'sources']) {
    for (const entry of list(doc, name)) {
      if (isText(entry.id) && !used.has(entry.id)) warn(`${name}/${entry.id}`, 'nothing references this entry');
    }
  }
  const byId = (id) => index.get(id)?.entry;
  for (const entry of intents) {
    const at = `intents/${entry.id}`;
    if (entry.kind === 'goal' && !('signal' in entry)) warn(at, 'cannot be verified: no achievement signal');
    else if (entry.kind === 'goal' && isObject(entry.signal) && !('threshold' in entry.signal)) {
      warn(at, 'observable but needs judgment: signal has no threshold');
    }
    const ids = [
      ...(Array.isArray(entry.assumptions) ? entry.assumptions : []),
      ...(Array.isArray(entry.contributesTo) ? entry.contributesTo : []).flatMap((link) =>
        isObject(link) && Array.isArray(link.assumptions) ? link.assumptions : [],
      ),
    ];
    for (const id of new Set(ids)) {
      if (byId(id)?.state === 'broken') warn(at, `relies on broken assumption "${id}"`);
    }
  }
  for (const entry of list(doc, 'obstacles')) {
    if (entry.state !== 'open' || !Array.isArray(entry.obstructs)) continue;
    for (const id of entry.obstructs) {
      if (byId(id)?.state === 'achieved' && index.get(id)?.array === 'intents') {
        warn(`obstacles/${entry.id}`, `open obstacle on achieved intent "${id}"`);
      }
    }
  }
  const dayOf = (date) => Date.parse(date) / 864e5;
  for (const name of ACTIVE_ARRAYS) {
    for (const entry of list(doc, name)) {
      let date = isDate(entry.reviewed) ? entry.reviewed : null;
      if (!date && Array.isArray(entry.basis)) {
        const dates = entry.basis
          .map((id) => (index.get(id)?.array === 'sources' ? index.get(id).entry.date : null))
          .filter(isDate)
          .sort();
        date = dates.at(-1) ?? null;
      }
      if (date && dayOf(today) - dayOf(date) > staleDays) {
        warn(`${name}/${entry.id}`, `stale: last confirmed or sourced ${date}, over ${staleDays} days before ${today}`);
      }
    }
  }
  const active = ACTIVE_ARRAYS.reduce((sum, name) => sum + list(doc, name).length, 0);
  if (active > budget) warn('file', `${active} active entries exceed the budget of ${budget}; prune or merge`);

  finish(active, list(doc, 'retired').length);
}

// Labeled, directional paths around the matched entries. Retrieval only: no verdicts.
const idsIn = (value) => (Array.isArray(value) ? value.filter(isText) : []);
const linksOf = (intent) => (Array.isArray(intent?.contributesTo) ? intent.contributesTo.filter(isObject) : []);
const nextOf = (intent) =>
  linksOf(intent)
    .map((link) => link.intent)
    .filter(isText);
const tidy = (lines) => [...new Set(lines)].sort();
const byIdMap = (doc, name) =>
  new Map(
    list(doc, name)
      .filter((e) => isText(e.id))
      .map((e) => [e.id, e]),
  );

function pathContext(doc) {
  return {
    intents: byIdMap(doc, 'intents'),
    problems: byIdMap(doc, 'problems'),
    assumptions: byIdMap(doc, 'assumptions'),
    constraints: list(doc, 'constraints'),
    tradeoffs: list(doc, 'tradeoffs'),
    exclusions: list(doc, 'exclusions'),
    obstacles: list(doc, 'obstacles'),
  };
}

const reliesOn = (intent, id) =>
  idsIn(intent.assumptions).includes(id) || linksOf(intent).some((link) => idsIn(link.assumptions).includes(id));
const intentsWhere = (ctx, test) => [...ctx.intents.values()].filter(test).map((intent) => intent.id);

// How each kind of entry finds the intents that anchor its paths.
const ANCHOR_RULES = {
  intents: (_ctx, entry) => [entry.id],
  problems: (ctx, entry) => intentsWhere(ctx, (i) => idsIn(i.addresses).includes(entry.id)),
  actors: (ctx, entry) =>
    intentsWhere(
      ctx,
      (i) => i.actor === entry.id || idsIn(i.addresses).some((id) => ctx.problems.get(id)?.actor === entry.id),
    ),
  assumptions: (ctx, entry) => intentsWhere(ctx, (i) => reliesOn(i, entry.id)),
  obstacles: (_ctx, entry) => idsIn(entry.obstructs),
  constraints: (_ctx, entry) => idsIn(entry.appliesTo),
  tradeoffs: (_ctx, entry) => idsIn(entry.between),
};
const anchorsOf = (ctx, { name, entry }) =>
  (ANCHOR_RULES[name]?.(ctx, entry) ?? []).filter((id) => ctx.intents.has(id));

// Every contributesTo chain from an intent to an intent with no outgoing link.
function chainsFrom(ctx, id, trail = [id]) {
  const next = nextOf(ctx.intents.get(id)).filter((to) => ctx.intents.has(to) && !trail.includes(to));
  if (next.length === 0) return [trail];
  return next.flatMap((to) => chainsFrom(ctx, to, [...trail, to]));
}

const mark = (ctx, id) => (ctx.intents.get(id)?.state === 'achieved' ? `${id} [achieved]` : id);

function whyLines(ctx, id) {
  const intent = ctx.intents.get(id);
  const lines = idsIn(intent.addresses).map((problem) => {
    const actor = ctx.problems.get(problem)?.actor;
    return `${mark(ctx, id)} -addresses-> ${problem}${isText(actor) ? ` -actor-> ${actor}` : ''}`;
  });
  if (isText(intent.actor)) lines.push(`${mark(ctx, id)} -actor-> ${intent.actor}`);
  return lines;
}

function upPaths(ctx, anchors) {
  const chains = anchors.flatMap((id) => chainsFrom(ctx, id));
  const reached = new Set(chains.flat());
  const lines = chains
    .filter((chain) => chain.length > 1)
    .map((chain) => chain.map((id) => mark(ctx, id)).join(' -contributesTo-> '));
  for (const id of reached) lines.push(...whyLines(ctx, id));
  return { lines, reached };
}

function rootOf(constraint) {
  const { origin } = constraint;
  if (isObject(origin)) return ` (origin ${origin.kind}${isText(origin.name) ? ` ${origin.name}` : ''})`;
  return Array.isArray(constraint.derivedFrom) ? ` (derivedFrom ${idsIn(constraint.derivedFrom).join(', ')})` : '';
}

// [constraint id, line] for each constraint that still holds for the chain.
function constraintLines(ctx, chain, seedConstraints) {
  const lines = [];
  for (const c of ctx.constraints) {
    if (!Array.isArray(c.appliesTo)) {
      if (chain.size > 0 || seedConstraints.has(c.id)) lines.push([c.id, `${c.id} [applies everywhere]${rootOf(c)}`]);
      continue;
    }
    for (const id of idsIn(c.appliesTo))
      if (chain.has(id)) lines.push([c.id, `${c.id} -appliesTo-> ${id}${rootOf(c)}`]);
  }
  return lines;
}

function tradeoffLines(ctx, chain) {
  return ctx.tradeoffs
    .filter((t) => idsIn(t.between).some((id) => chain.has(id)))
    .map((t) => {
      const first = isObject(t.precedence) && isText(t.precedence.first) ? t.precedence.first : null;
      return `${t.id} -between-> ${idsIn(t.between).join(', ')} [${first ? `precedence ${first}` : 'no precedence'}]`;
    });
}

// Intents that contribute, transitively, to an anchor.
function dependentLines(ctx, anchors) {
  const lines = [];
  const seen = new Set(anchors);
  const queue = [...anchors];
  for (const id of queue) {
    for (const intent of ctx.intents.values()) {
      if (!nextOf(intent).includes(id)) continue;
      lines.push(`${intent.id} -contributesTo-> ${id}`);
      if (!seen.has(intent.id)) {
        seen.add(intent.id);
        queue.push(intent.id);
      }
    }
  }
  return lines;
}

function assumptionLines(ctx, chain) {
  const state = (id) => `${id} [${ctx.assumptions.get(id)?.state ?? 'unknown'}]`;
  const lines = [];
  for (const id of chain) {
    const intent = ctx.intents.get(id);
    for (const a of idsIn(intent.assumptions)) lines.push(`${id} -assumes-> ${state(a)}`);
    for (const link of linksOf(intent)) {
      for (const a of idsIn(link.assumptions))
        lines.push(`${id} -contributesTo-> ${link.intent} -assumes-> ${state(a)}`);
    }
  }
  return lines;
}

function obstacleLines(ctx, chain) {
  return ctx.obstacles.flatMap((o) =>
    idsIn(o.obstructs)
      .filter((id) => chain.has(id))
      .map((id) => `${o.id} [${o.state}] -obstructs-> ${id}`),
  );
}

// Longest chains of rules derived from each root (a chain that another chain extends is dropped).
function ruleLines(nodes, roots) {
  const lines = [...roots].flatMap((root) =>
    derivedChains(nodes, root).map(([, chain]) => chain.join(' <-derivedFrom- ')),
  );
  return lines.filter((line) => !lines.some((other) => other.startsWith(`${line} <-derivedFrom- `)));
}

function buildPaths(doc, seeds, registry) {
  const ctx = pathContext(doc);
  const anchors = [...new Set(seeds.flatMap((seed) => anchorsOf(ctx, seed)))];
  const { lines: upLines, reached } = upPaths(ctx, anchors);
  const seedConstraints = new Set(seeds.filter((s) => s.name === 'constraints').map((s) => s.entry.id));
  const limits = constraintLines(ctx, reached, seedConstraints);
  const roots = new Set([...limits.map(([id]) => id), ...seedConstraints]);
  const exclusions = ctx.exclusions.map((e) => `${e.id} [excluded]`);
  return {
    up: tidy(upLines),
    sideways: tidy([...limits.map(([, line]) => line), ...tradeoffLines(ctx, reached), ...exclusions]),
    down: tidy([
      ...dependentLines(ctx, anchors),
      ...assumptionLines(ctx, reached),
      ...obstacleLines(ctx, reached),
      ...ruleLines(traceNodes(doc, registry), roots),
    ]),
  };
}

function runQuery() {
  const doc = load();
  if (!isObject(doc)) {
    console.log(`error\t${file}\tthe top level must be a JSON object`);
    process.exit(1);
  }
  const lower = terms.map((term) => term.toLowerCase());
  const entries = ARRAYS.flatMap((name) => list(doc, name).map((entry) => ({ name, entry })));
  const matches = ({ entry }) =>
    lower.includes(String(entry.id).toLowerCase()) ||
    (typeof entry.meaning === 'string' && lower.some((term) => entry.meaning.toLowerCase().includes(term)));
  const seeds = entries.filter((item) => item.name !== 'retired' && matches(item));
  const seedIds = new Set(seeds.map(({ entry }) => entry.id));
  for (const { entry } of entries) {
    if (entry.actor !== undefined && seedIds.has(entry.actor) && list(doc, 'problems').includes(entry)) {
      seedIds.add(entry.id);
    }
  }

  const intents = list(doc, 'intents');
  const included = new Set();
  const touched = (entry) => seedIds.has(entry.id) || refsOf(entry).some((id) => seedIds.has(id));
  for (const intent of intents) {
    if (touched(intent) || [...seedIds].some((id) => refsOf(byIdIn(id)).includes(intent.id))) included.add(intent.id);
  }
  function byIdIn(id) {
    return entries.find(({ entry }) => entry.id === id)?.entry ?? {};
  }
  const up = (id) => intents.find((i) => i.id === id)?.contributesTo?.map((l) => l?.intent) ?? [];
  const down = (id) =>
    intents
      .filter((i) => Array.isArray(i.contributesTo) && i.contributesTo.some((l) => l?.intent === id))
      .map((i) => i.id);
  for (const step of [up, down]) {
    const queue = [...included].filter((id) => intents.some((i) => i.id === id));
    for (const id of queue) {
      for (const next of step(id)) {
        if (typeof next === 'string' && !included.has(next) && intents.some((i) => i.id === next)) {
          included.add(next);
          queue.push(next);
        }
      }
    }
  }
  const chosen = intents.filter((i) => included.has(i.id));

  const keep = new Map(ARRAYS.map((name) => [name, new Set()]));
  const add = (name, id) => {
    if (typeof id === 'string' && list(doc, name).some((entry) => entry.id === id)) keep.get(name).add(id);
  };
  for (const { name, entry } of seeds) add(name, entry.id);
  for (const intent of chosen) {
    add('intents', intent.id);
    add('actors', intent.actor);
    for (const id of intent.addresses ?? []) add('problems', id);
    for (const id of intent.assumptions ?? []) add('assumptions', id);
    for (const link of Array.isArray(intent.contributesTo) ? intent.contributesTo : []) {
      for (const id of link?.assumptions ?? []) add('assumptions', id);
    }
  }
  for (const problem of list(doc, 'problems')) if (keep.get('problems').has(problem.id)) add('actors', problem.actor);
  for (const c of list(doc, 'constraints')) {
    if (!Array.isArray(c.appliesTo) || c.appliesTo.some((id) => included.has(id))) add('constraints', c.id);
  }
  for (const t of list(doc, 'tradeoffs')) {
    if (Array.isArray(t.between) && t.between.some((id) => included.has(id))) add('tradeoffs', t.id);
  }
  for (const o of list(doc, 'obstacles')) {
    if (Array.isArray(o.obstructs) && o.obstructs.some((id) => included.has(id))) add('obstacles', o.id);
  }
  for (const e of list(doc, 'exclusions')) add('exclusions', e.id);
  // Add the rules a kept constraint derives from, and the rules that derive from it.
  const constraints = list(doc, 'constraints');
  const derivedQueue = [...keep.get('constraints')];
  for (const id of derivedQueue) {
    const self = constraints.find((c) => c.id === id);
    const near = [
      ...(Array.isArray(self?.derivedFrom) ? self.derivedFrom : []),
      ...constraints.filter((c) => Array.isArray(c.derivedFrom) && c.derivedFrom.includes(id)).map((c) => c.id),
    ];
    for (const next of near) {
      if (constraints.some((c) => c.id === next) && !keep.get('constraints').has(next)) {
        keep.get('constraints').add(next);
        derivedQueue.push(next);
      }
    }
  }
  for (const name of ACTIVE_ARRAYS) {
    for (const entry of list(doc, name)) {
      if (!keep.get(name).has(entry.id)) continue;
      for (const id of Array.isArray(entry.basis) ? entry.basis : []) add('sources', id);
      for (const link of Array.isArray(entry.contributesTo) ? entry.contributesTo : []) {
        for (const id of Array.isArray(link?.basis) ? link.basis : []) add('sources', id);
      }
    }
  }

  const result = {};
  for (const name of ARRAYS) {
    if (name === 'retired') {
      const retired = list(doc, 'retired').map(({ id, meaning, reason, replacedBy, consider }) => {
        const item = { id, meaning, reason };
        if (replacedBy !== undefined) item.replacedBy = replacedBy;
        if (consider !== undefined) item.consider = consider;
        return item;
      });
      if (retired.length > 0) result.retired = retired;
    } else {
      const items = list(doc, name).filter((entry) => keep.get(name).has(entry.id));
      if (items.length > 0) result[name] = items;
    }
  }
  result.paths = buildPaths(doc, seeds, loadRegistry());
  console.log(JSON.stringify(result, null, 2));
}

// Constraints and active registry entries, each with the rules it derives from.
function traceNodes(doc, registry) {
  const nodes = new Map();
  for (const c of list(doc, 'constraints')) {
    if (isText(c.id))
      nodes.set(c.id, { origin: c.origin, derivedFrom: Array.isArray(c.derivedFrom) ? c.derivedFrom : [] });
  }
  for (const [id, entry] of registry?.active ?? []) nodes.set(id, { derivedFrom: entry.derivedFrom });
  return nodes;
}

const sameRef = (ref, target) =>
  ref === target || (refKind(target) === 'code' && !target.includes('#') && codePath(ref) === target);

// Every rule that depends on start, each with the chain from start: [id, [start, ..., id]].
function derivedChains(nodes, start) {
  const found = [];
  const seen = new Set();
  const queue = [[start, [start]]];
  for (const [ref, chain] of queue) {
    for (const [id, node] of nodes) {
      if (seen.has(id) || !node.derivedFrom.some((item) => sameRef(item, ref))) continue;
      seen.add(id);
      found.push([id, [...chain, id]]);
      queue.push([id, [...chain, id]]);
    }
  }
  return found;
}

function runTrace() {
  const doc = load();
  if (!isObject(doc)) {
    console.log(`error\t${file}\tthe top level must be a JSON object`);
    process.exit(1);
  }
  const nodes = traceNodes(doc, loadRegistry());
  const out = [];
  let upCount = 0;
  let downCount = 0;
  for (const start of terms) {
    // Upstream: toward the root rule.
    const seenUp = new Set([start]);
    const upQueue = [start];
    for (const ref of upQueue) {
      const node = nodes.get(ref);
      if (!node) continue;
      if (node.origin) {
        const { kind, name } = node.origin;
        out.push(['upstream', ref, `origin ${kind}${name ? ` ${name}` : ''}`]);
        upCount++;
      }
      for (const next of node.derivedFrom) {
        out.push(['upstream', ref, `derives from ${next}`]);
        upCount++;
        if (!seenUp.has(next)) {
          seenUp.add(next);
          upQueue.push(next);
        }
      }
    }
    // Downstream: every rule that depends on it.
    for (const [id, chain] of derivedChains(nodes, start)) {
      out.push(['derived', id, chain.join(' <- ')]);
      downCount++;
    }
  }
  for (const line of out) console.log(line.join('\t'));
  console.log(`ok\t${upCount} upstream, ${downCount} derived`);
}

if (command === 'check') runCheck();
else if (command === 'query') runQuery();
else runTrace();
