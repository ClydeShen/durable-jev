#!/usr/bin/env node
// Context window helper with two modes:
// - `status`: status-line command reading stdin JSON (`session_id`, `context_window.used_percentage`),
//   printing `context <N>%` (with handoff advice at >=75%), keeping latest per-session state in
//   `AGENT_CONTEXT_STATE` (default `~/.agents/context-window/state.json`), and pruning entries >24h.
// - `warn`: hook command reading stdin JSON (`session_id`, `hook_event_name`) and emitting a
//   one-time `additionalContext` warning when usage reaches >=75% until it drops below 75%.
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';

const WARN_AT_PERCENT = 75;
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const STATE_FILE =
  process.env.AGENT_CONTEXT_STATE?.trim() || join(homedir(), '.agents', 'context-window', 'state.json');

// The state holds only the latest value per session: { "<session>": { usedPercent, warned, at } }.
function readState() {
  try {
    const state = JSON.parse(readFileSync(STATE_FILE, 'utf8'));
    return state && typeof state === 'object' && !Array.isArray(state) ? state : {};
  } catch {
    return {};
  }
}
function writeState(state) {
  const dir = dirname(STATE_FILE);
  mkdirSync(dir, { recursive: true });
  const tmp = join(dir, `${basename(STATE_FILE)}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`);
  try {
    writeFileSync(tmp, JSON.stringify(state));
    renameSync(tmp, STATE_FILE);
  } finally {
    rmSync(tmp, { force: true });
  }
}

function parseInput(raw) {
  try {
    const data = JSON.parse(raw || '{}');
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

function showStatus(statusLine) {
  const rawPercent = statusLine.context_window?.used_percentage;
  const usedPercent = typeof rawPercent === 'number' && Number.isFinite(rawPercent) ? Math.floor(rawPercent) : 0;
  const session = statusLine.session_id;
  if (session) {
    const state = readState();
    const before = JSON.stringify(state);
    for (const [id, entry] of Object.entries(state))
      if (!(Date.now() - Date.parse(entry?.at) < MAX_AGE_MS)) delete state[id];
    const dropped = JSON.stringify(state) !== before;
    if (dropped || state[session]?.usedPercent !== usedPercent) {
      const warned = usedPercent >= WARN_AT_PERCENT && state[session]?.warned === true;
      state[session] = { usedPercent, warned, at: new Date().toISOString() };
      writeState(state);
    }
  }
  const handoffAdvice = usedPercent >= WARN_AT_PERCENT ? ' - stop at a natural point and write the handoff' : '';
  console.log(`context ${usedPercent}%${handoffAdvice}`);
}

function warnAgent(hook) {
  if (!hook.session_id) return;
  const state = readState();
  const entry = Object.hasOwn(state, hook.session_id) ? state[hook.session_id] : undefined;
  if (!entry || !(entry.usedPercent >= WARN_AT_PERCENT) || entry.warned === true) return;
  writeState({ ...state, [hook.session_id]: { ...entry, warned: true } });
  const additionalContext = `This session has used ${entry.usedPercent}% of its context window. Finish the current verified step, write the handoff, and suggest a new session.`;
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: hook.hook_event_name, additionalContext } }));
}

let input = '';
process.stdin.on('data', (chunk) => (input += chunk));
process.stdin.on('end', () => {
  const data = parseInput(input);
  if (process.argv[2] === 'warn') warnAgent(data);
  else showStatus(data);
});
