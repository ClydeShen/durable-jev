#!/usr/bin/env node
import { appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const COLUMNS = ['ts', 'phase', 'decision', 'why', 'evidence', 'result'];
const FORMULA_START = /^[=+\-@]/;
const USAGE = `usage: node decision-trail.mjs [--root <dir>] <task-slug> ${COLUMNS.slice(1).join(' ')}`;

const toCell = (value) => {
  const cell = String(value)
    .replace(/[\t\r\n]+/g, ' ')
    .trim();
  return FORMULA_START.test(cell) ? `'${cell}` : cell;
};
const toRow = (cells) => `${cells.map(toCell).join('\t')}\n`;

const failUsage = () => {
  console.error(USAGE);
  process.exit(2);
};

const args = process.argv.slice(2);
if (args.length === 0) {
  console.log(`${USAGE}\nrow format: ${COLUMNS.join('\t')}`);
  process.exit(0);
}

let rootArg;
const positional = [];
for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === '--root') {
    if (rootArg !== undefined || i + 1 >= args.length || !args[i + 1]) failUsage();
    rootArg = args[i + 1];
    i += 1;
  } else if (arg.startsWith('--root=')) {
    const value = arg.slice('--root='.length);
    if (rootArg !== undefined || !value) failUsage();
    rootArg = value;
  } else {
    positional.push(arg);
  }
}

const [task, ...entry] = positional;
if (!/^[a-z0-9][a-z0-9-]*$/.test(task ?? '') || entry.length !== COLUMNS.length - 1) failUsage();

const auditDir = join(resolve(rootArg ?? '.'), '.audit');
const log = join(auditDir, `${task}.tsv`);
mkdirSync(auditDir, { recursive: true });
if (!existsSync(log)) appendFileSync(log, `${COLUMNS.join('\t')}\n`);
appendFileSync(log, toRow([new Date().toISOString(), ...entry]));
console.log(log);
