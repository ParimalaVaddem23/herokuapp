import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PROTECTED_BRANCHES, currentBranch, readInput } from './_lib.mjs';

const REQUIRED = ['BASE_URL', 'AUTH_USERNAME', 'AUTH_PASSWORD', 'ENV'];

const input = await readInput();
const cwd = input.cwd || process.cwd();
const lines = [];

const branch = currentBranch(cwd);
if (branch) {
  lines.push(`Git branch: ${branch}`);
  if (PROTECTED_BRANCHES.includes(branch)) {
    lines.push(
      `WARNING: on '${branch}'. Create a feature branch named <TICKET>-<short-description> before committing or opening a PR.`,
    );
  }
}

// Only variable names are reported, never values.
const envPath = join(cwd, '.env');
if (!existsSync(envPath)) {
  lines.push('WARNING: .env is missing. Ask the user to copy .env.example to .env and fill it in (Claude cannot read .env).');
} else {
  const set = new Set();
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][\w]*)\s*=\s*(.*?)\s*$/);
    if (match && match[2].replace(/^['"]|['"]$/g, '') !== '') set.add(match[1]);
  }
  const missing = REQUIRED.filter((name) => !set.has(name));
  lines.push(
    missing.length
      ? `WARNING: .env is missing values for: ${missing.join(', ')}.`
      : '.env present with all required variables set.',
  );
}

process.stdout.write(lines.join('\n') + '\n');
process.exit(0);
