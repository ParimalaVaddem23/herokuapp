import { existsSync, readFileSync } from 'node:fs';
import { normalizePath, readInput } from './_lib.mjs';

const input = await readInput();
const filePath = input.tool_input?.file_path;

if (!/(^|\/)tests\/BOOK-[^/]+\.spec\.ts$/.test(normalizePath(filePath)) || !existsSync(filePath)) process.exit(0);

const source = readFileSync(filePath, 'utf8');
const createsBookings = /\.createBooking\(/.test(source);
const cleansUp = /finally\s*\{[\s\S]*\.deleteBooking\(/.test(source);

if (createsBookings && !cleansUp) {
  process.stderr.write(
    `${normalizePath(filePath)} calls createBooking() but has no \`finally\` block that calls deleteBooking(). ` +
      'Tests hit a real remote service, so every created booking must be deleted in a finally block ' +
      '(downgrade cleanup failures to console.warn with only the first error line).\n',
  );
  process.exit(2);
}
process.exit(0);
