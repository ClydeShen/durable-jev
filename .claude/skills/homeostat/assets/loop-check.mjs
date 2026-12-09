#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    root: { type: 'string', default: '.' },
    today: { type: 'string' },
    help: { type: 'boolean', short: 'h', default: false },
  },
});
if (values.help) {
  console.log(
    [
      'Usage: node loop-check.mjs [--root <dir>] [--today YYYY-MM-DD] [--help]',
      '',
      'Read-only check of harness/lessons.md and harness/registry.md (missing files treated as empty).',
      'TSV output lines:',
      '  error\\t<where>\\t<message>',
      '  signal\\t<id>\\t<where>\\t<message>',
      '  ok\\t<n> lessons, <m> entries, <e> errors, <s> signals',
      'Exit codes: 0 when 0 errors (even with signals), 1 when >= 1 error.',
    ].join('\n'),
  );
  process.exit(0);
}
const root = resolve(values.root);
const today = values.today ?? new Date().toLocaleDateString('en-CA');

const LESSON_FIELDS = ['Class', 'State', 'Signal', 'Evidence', 'Cause', 'Prevention'];
const ENTRY_FIELDS = [
  'Enforced by',
  'Level',
  'Reason',
  'Origin',
  'Removal effect',
  'Proof',
  'Effective',
  'Review by',
  'Exceptions',
];
const STATES = ['candidate', 'recurring', 'strong', 'accepted'];
const SIGNALS = ['user-correction', 'missed-by-checks', 'not-useful'];
const LEVELS = ['structure', 'type', 'lint', 'test', 'hook', 'ci', 'script', 'text', 'review'];
const POLICIES = { 'Comment policy': ['keep', 'none-in-code'], 'Lint severity policy': ['any', 'off-or-error'] };

const errors = [];
const signals = [];
const fail = (where, message) => errors.push(['error', where, message]);
const signal = (id, where, message) => signals.push(['signal', id, where, message]);
const isDate = (text) =>
  /^\d{4}-\d\d-\d\d$/.test(text) && !Number.isNaN(Date.parse(text)) && new Date(text).toISOString().startsWith(text);

const findClosingTicks = (line, from, len) => {
  for (let i = from; i < line.length; ) {
    if (line[i] !== '`') {
      i += 1;
      continue;
    }
    let run = 0;
    while (line[i + run] === '`') run += 1;
    if (run === len) return i;
    i += run;
  }
  return -1;
};

const stripIgnored = (text) => {
  const out = [];
  let fence = null;
  let inComment = false;
  for (const line of text.split(/\r?\n/)) {
    if (fence) {
      const close = /^\s*(`{3,}|~{3,})\s*$/.exec(line);
      if (close && close[1][0] === fence.char && close[1].length >= fence.len) fence = null;
      continue;
    }
    if (!inComment) {
      const open = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
      if (open && !(open[1][0] === '`' && open[2].includes('`'))) {
        fence = { char: open[1][0], len: open[1].length };
        continue;
      }
    }
    let cleaned = '';
    for (let pos = 0; pos < line.length; ) {
      if (inComment) {
        const end = line.indexOf('-->', pos);
        if (end === -1) break;
        inComment = false;
        pos = end + 3;
      } else if (line[pos] === '`') {
        let len = 0;
        while (line[pos + len] === '`') len += 1;
        const end = findClosingTicks(line, pos + len, len);
        const spanEnd = end === -1 ? pos + len : end + len;
        cleaned += line.slice(pos, spanEnd);
        pos = spanEnd;
      } else if (line.startsWith('<!--', pos)) {
        inComment = true;
        pos += 4;
      } else {
        cleaned += line[pos];
        pos += 1;
      }
    }
    if (!inComment && cleaned !== line) {
      const open = /^\s*(`{3,}|~{3,})(.*)$/.exec(cleaned);
      if (open && !(open[1][0] === '`' && open[2].includes('`'))) {
        fence = { char: open[1][0], len: open[1].length };
        continue;
      }
    }
    if (cleaned !== '' || line === '') out.push(cleaned);
  }
  return out.join('\n');
};

const read = (name) => {
  const file = join(root, 'harness', name);
  return existsSync(file) ? stripIgnored(readFileSync(file, 'utf8')) : '';
};

const sections = (text, prefix) => {
  const found = [];
  let current;
  for (const line of text.split(/\r?\n/)) {
    const heading = /^## (.*)$/.exec(line);
    if (heading) {
      current = { title: heading[1].trimEnd(), fields: new Map(), duplicates: new Set() };
      found.push(current);
      continue;
    }
    const field = /^- ([^:]+): ?(.*)$/.exec(line);
    if (field && current) {
      if (current.fields.has(field[1])) current.duplicates.add(field[1]);
      else current.fields.set(field[1], field[2].trim());
    }
  }
  return found.filter((s) => s.title.startsWith(`${prefix}-`) || s.title === 'Policies' || s.title === 'Removed');
};

const removedLines = (text) => {
  const lines = [];
  let inside = false;
  for (const line of text.split(/\r?\n/)) {
    if (/^## /.test(line)) inside = line.trim() === '## Removed';
    else if (inside && /^- /.test(line)) lines.push(line.trimEnd());
  }
  return lines;
};

const records = (text, prefix) => {
  const file = prefix === 'L' ? 'lessons.md' : 'registry.md';
  const list = [];
  const seen = new Set();
  let policies = new Map();
  for (const section of sections(text, prefix)) {
    if (section.title === 'Policies') {
      for (const name of section.duplicates) fail(file, `duplicate field ${name}`);
      policies = section.fields;
      continue;
    }
    if (section.title === 'Removed') continue;
    const match = new RegExp(`^(${prefix}-\\d{4}): (\\S.*)$`).exec(section.title);
    if (!match) {
      fail(section.title, 'malformed ID or title');
      continue;
    }
    for (const name of section.duplicates) fail(match[1], `duplicate field ${name}`);
    if (seen.has(match[1])) fail(match[1], 'duplicate ID');
    seen.add(match[1]);
    list.push({ id: match[1], fields: section.fields });
  }
  return { list, ids: seen, policies };
};

const requireFields = (record, names) => {
  for (const name of names) if (!record.fields.get(name)) fail(record.id, `missing field ${name}`);
};
const checkDate = (record, name, value) => {
  if (!isDate(value)) fail(record.id, `malformed date in ${name}: ${value}`);
};

const lessons = records(read('lessons.md'), 'L');
const registryText = read('registry.md');
const registry = records(registryText, 'R');
const removed = new Map();
for (const line of removedLines(registryText)) {
  const match = /^- (R-\d{4}) (\S[^:]*): removed (\S+); (\S.*); return when (\S.*)$/.exec(line);
  if (!match) {
    fail('registry.md', `malformed Removed line: ${line}`);
    continue;
  }
  if (!isDate(match[3])) fail(match[1], `malformed date in Removed: ${match[3]}`);
  removed.set(match[1], match[3]);
}
for (const id of removed.keys()) if (registry.ids.has(id)) fail(id, `${id} is both live and removed`);

// INTENT constraint and intent IDs, for Derived from links; null when the project has no readable INTENT.
const intent = (() => {
  const file = join(root, 'harness', 'INTENT.json');
  if (!existsSync(file)) return null;
  try {
    const doc = JSON.parse(readFileSync(file, 'utf8'));
    const ids = new Map();
    for (const name of ['constraints', 'intents'])
      for (const item of Array.isArray(doc[name]) ? doc[name] : []) if (item?.id) ids.set(item.id, 'active');
    for (const item of Array.isArray(doc.retired) ? doc.retired : []) if (item?.id) ids.set(item.id, 'retired');
    return ids;
  } catch {
    return null;
  }
})();

let threshold = 2;
let budget = null;
const policy = (name) => registry.policies.get(name);
if (policy('Recurrence threshold') !== undefined) {
  if (/^[1-9]\d*$/.test(policy('Recurrence threshold'))) threshold = Number(policy('Recurrence threshold'));
  else fail('registry.md', `invalid Recurrence threshold: ${policy('Recurrence threshold')}`);
}
if (policy('Registry budget') !== undefined && policy('Registry budget') !== 'none') {
  if (/^\d+$/.test(policy('Registry budget'))) budget = Number(policy('Registry budget'));
  else fail('registry.md', `invalid Registry budget: ${policy('Registry budget')}`);
}
for (const [name, allowed] of Object.entries(POLICIES)) {
  if (policy(name) !== undefined && !allowed.includes(policy(name)))
    fail('registry.md', `invalid ${name}: ${policy(name)}`);
}

const openClasses = new Map();
for (const lesson of lessons.list) {
  const get = (name) => lesson.fields.get(name) ?? '';
  requireFields(lesson, LESSON_FIELDS);
  if (get('Class') && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(get('Class')))
    fail(lesson.id, `invalid Class: ${get('Class')}`);
  if (get('State') && !STATES.includes(get('State'))) fail(lesson.id, `invalid State: ${get('State')}`);
  if (get('Signal') && !SIGNALS.includes(get('Signal'))) fail(lesson.id, `invalid Signal: ${get('Signal')}`);
  if (get('Serious') && get('Serious') !== 'yes') fail(lesson.id, `invalid Serious: ${get('Serious')}`);
  if (get('State') === 'accepted' && get('Cause') && !/;\s*accepted:\s*\S/.test(get('Cause')))
    fail(lesson.id, 'State accepted needs "; accepted: <reason>" in Cause');
  const items = get('Evidence')
    .split(';')
    .map((item) => item.trim())
    .filter(Boolean);
  for (const item of items) checkDate(lesson, 'Evidence', item.split(/\s+/)[0]);
  if (get('Prevention') && get('Prevention') !== 'none' && !/^R-\d{4}(, R-\d{4})*$/.test(get('Prevention')))
    fail(lesson.id, 'Prevention must be registry IDs or none');
  for (const item of get('Tried')
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)) {
    const tried = /^(\S+) rung [1-5] \S.*: (rejected|failed proof|recurred)$/.exec(item);
    if (!tried) fail(lesson.id, `malformed Tried item: ${item}`);
    else checkDate(lesson, 'Tried', tried[1]);
  }
  const prevention = get('Prevention').match(/R-\d{4}/g) ?? [];
  const effectiveOf = (id) => registry.list.find((entry) => entry.id === id)?.fields.get('Effective');
  if (get('State') === 'strong') {
    for (const id of prevention)
      if (effectiveOf(id) === 'pending')
        fail(lesson.id, `State strong needs a kept prevention; ${id} Effective is pending`);
    const effective = prevention
      .map((id) => ({ id, date: effectiveOf(id) }))
      .filter((item) => isDate(item.date))
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    const latest = items
      .map((item) => item.split(/\s+/)[0])
      .filter(isDate)
      .sort()
      .at(-1);
    if (effective && latest > effective.date)
      signal(
        'recurred-after-prevention',
        lesson.id,
        `event ${latest} after ${effective.id} took effect ${effective.date}`,
      );
  }
  if (get('State') === 'strong' && !prevention.length)
    fail(lesson.id, 'State strong needs a registry ID in Prevention');
  for (const id of prevention) {
    if (removed.has(id)) fail(lesson.id, `Prevention names removed entry ${id}`);
    else if (!registry.ids.has(id)) fail(lesson.id, `Prevention names missing entry ${id}`);
  }
  if (['candidate', 'recurring'].includes(get('State'))) {
    const other = openClasses.get(get('Class'));
    if (other) fail(lesson.id, `Class ${get('Class')} is also open in ${other}`);
    else openClasses.set(get('Class'), lesson.id);
  }
  const serious = get('Serious') === 'yes';
  if (get('State') === 'candidate' && (items.length >= threshold || serious))
    signal('threshold-reached', lesson.id, 'set State to recurring');
}

for (const entry of registry.list) {
  const get = (name) => entry.fields.get(name) ?? '';
  requireFields(entry, ENTRY_FIELDS);
  if (get('Level') && !LEVELS.includes(get('Level'))) fail(entry.id, `invalid Level: ${get('Level')}`);
  if (['text', 'review'].includes(get('Level')) && !get('Interim for'))
    fail(entry.id, `Level ${get('Level')} needs Interim for`);
  const origin = get('Origin');
  if (origin) {
    const decision = /^decision (\d{4}-\d{2}-\d{2})$/.exec(origin);
    if (/^L-\d{4}(?:,\s*L-\d{4})*$/.test(origin)) {
      for (const id of origin.match(/L-\d{4}/g) ?? [])
        if (!lessons.ids.has(id)) fail(entry.id, `Origin names missing lesson ${id}`);
    } else if (decision) {
      checkDate(entry, 'Origin', decision[1]);
    } else if (!/^(?:component|external) \S/.test(origin)) {
      fail(entry.id, `invalid Origin: ${origin}`);
    }
  }
  const derivedFrom = get('Derived from');
  if (entry.fields.has('Derived from') && !derivedFrom) fail(entry.id, 'Derived from is empty; write none');
  for (const ref of derivedFrom
    .split(/[,;]/)
    .map((part) => part.replaceAll('`', '').trim())
    .filter((part) => part && part !== 'none')) {
    if (ref === entry.id) fail(entry.id, 'Derived from names the entry itself');
    else if (/^R-\d{4}$/.test(ref)) {
      if (removed.has(ref)) signal('upstream-changed', entry.id, `derives from removed entry ${ref}; review it`);
      else if (!registry.ids.has(ref)) fail(entry.id, `Derived from names missing entry ${ref}`);
    } else if (/[/.#]/.test(ref)) {
      if (!existsSync(join(root, ref.split('#')[0])))
        signal('upstream-changed', entry.id, `derives from ${ref}, but the file does not exist`);
    } else if (intent) {
      const state = intent.get(ref);
      if (state === 'retired')
        signal('upstream-changed', entry.id, `derives from retired INTENT entry ${ref}; review it`);
      else if (!state) fail(entry.id, `Derived from names ${ref}, which is not a constraint or intent in INTENT`);
    }
  }
  const proof = get('Proof');
  if (proof) {
    const match = /^(?:(\d{4}-\d{2}-\d{2})|pending) (?:red-green|replay)(?:,\s*\S.*)?$/.exec(proof);
    if (!match) fail(entry.id, `invalid Proof: ${proof}`);
    else if (match[1]) checkDate(entry, 'Proof', match[1]);
  }
  if (get('Effective') && get('Effective') !== 'pending') checkDate(entry, 'Effective', get('Effective'));
  const review = get('Review by');
  if (review) checkDate(entry, 'Review by', review);
  for (const item of get('Exceptions')
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)) {
    if (item === 'none') continue;
    if (!/\bapproved by\s+\S/.test(item)) fail(entry.id, `missing approved by in Exceptions: ${item}`);
    const expiry = /\bexpires ([^\s,]+)/.exec(item)?.[1];
    if (!expiry) {
      fail(entry.id, `missing expires in Exceptions: ${item}`);
      continue;
    }
    checkDate(entry, 'Exceptions', expiry);
    if (isDate(expiry) && expiry < today) signal('exception-expired', entry.id, `exception expired ${expiry}`);
  }
  if (isDate(review) && review < today) signal('review-due', entry.id, `past Review by ${review}`);
}
if (budget !== null && registry.list.length > budget)
  signal('over-budget', 'registry.md', `${registry.list.length} entries, budget ${budget}`);

const lines = [
  ...errors,
  ...signals,
  [
    'ok',
    `${lessons.list.length} lessons, ${registry.list.length} entries, ${errors.length} errors, ${signals.length} signals`,
  ],
];
console.log(lines.map((line) => line.join('\t')).join('\n'));
process.exit(errors.length ? 1 : 0);
