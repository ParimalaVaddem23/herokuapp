import { existsSync, unlinkSync } from 'node:fs';
import { readInput, runTypeCheck, touchedMarker } from './_lib.mjs';

const input = await readInput();

// Already blocked once this turn; do not trap Claude in a loop.
if (input.stop_hook_active) process.exit(0);

const marker = touchedMarker(input.session_id);
if (!existsSync(marker)) process.exit(0);

const { ok, output } = runTypeCheck(input.cwd);
if (ok) {
  try {
    unlinkSync(marker);
  } catch {
    // best effort
  }
  process.exit(0);
}

const trimmed = output.split('\n').slice(0, 30).join('\n');
process.stderr.write(`Do not finish yet: \`npx tsc --noEmit\` still fails after your test edits.\n${trimmed}\n`);
process.exit(2);
