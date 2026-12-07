import { writeFileSync } from 'node:fs';
import { isTsTarget, readInput, runTypeCheck, touchedMarker } from './_lib.mjs';

const input = await readInput();
if (!isTsTarget(input.tool_input?.file_path)) process.exit(0);

// Lets the Stop hook know TypeScript changed during this session.
try {
  writeFileSync(touchedMarker(input.session_id), String(Date.now()));
} catch {
  // best effort
}

const { ok, output } = runTypeCheck(input.cwd);
if (!ok) {
  const trimmed = output.split('\n').slice(0, 30).join('\n');
  process.stderr.write(`tsc --noEmit reported errors after this edit. Fix them:\n${trimmed}\n`);
  process.exit(2);
}
process.exit(0);
