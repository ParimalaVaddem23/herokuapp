import { block, normalizePath, readInput } from './_lib.mjs';

const input = await readInput();
const args = input.tool_input ?? {};
const filePath = normalizePath(args.file_path);

if (!/(^|\/)tests\/[^/]+\.spec\.ts$/.test(filePath)) process.exit(0);

const content = String(args.content ?? args.new_string ?? '');

if (/from\s+['"]@playwright\/test['"]/.test(content)) {
  block(
    "Blocked by spec-conventions: import `test` and `expect` from './fixtures', not '@playwright/test'.",
  );
}

// Playwright's call log appends the Cookie token after the first line of an error message.
const leaky = content.split('\n').find(
  (line) =>
    /console\.(log|warn|error|info|debug)\(/.test(line) &&
    /(\(|,|\$\{)\s*(error|err|e|ex)\s*(\)|,|\}|\.message|\.stack)/.test(line) &&
    !/split\(/.test(line),
);
if (leaky) {
  block(
    'Blocked by spec-conventions: do not log a whole error (the call log contains the Cookie token). ' +
      "Log only the first line: `(error instanceof Error ? error.message : String(error)).split('\\n')[0]`.",
  );
}

process.exit(0);
