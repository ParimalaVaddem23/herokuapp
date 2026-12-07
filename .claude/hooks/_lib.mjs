import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const PROTECTED_BRANCHES = ['main', 'master', 'develop'];

export async function readInput() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  try {
    return raw.trim() ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function block(message) {
  process.stderr.write(`${message}\n`);
  process.exit(2);
}

export function warn(message) {
  process.stdout.write(
    JSON.stringify({
      systemMessage: message,
      hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: message },
    }),
  );
  process.exit(0);
}

export const normalizePath = (p = '') => String(p).replace(/\\/g, '/');

export function currentBranch(cwd) {
  try {
    return execFileSync('git', ['branch', '--show-current'], { cwd, encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}

// Uses the project-local compiler: `npx tsc` resolves to an unrelated stub package when typescript is not installed.
export function runTypeCheck(cwd) {
  const tsc = join(cwd, 'node_modules', 'typescript', 'bin', 'tsc');
  if (!existsSync(tsc)) return { ok: true, skipped: true, output: '' };
  const result = spawnSync(process.execPath, [tsc, '--noEmit'], { cwd, encoding: 'utf8', timeout: 110_000 });
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim();
  return { ok: result.status === 0, output };
}

export const touchedMarker = (sessionId) => join(tmpdir(), `claude-ts-touched-${sessionId || 'nosession'}`);

// Commit/tag message text (heredoc bodies, -m/--message strings) is never executed as a path,
// so path- and credential-sniffing checks should not scan it. Only applies to `git commit`/`git tag`.
export function stripGitMessageContent(command) {
  if (!/\bgit\s+(?:-\S+\s+)*(?:commit|tag)\b/.test(command)) return command;
  return command
    .replace(/<<-?\s*['"]?(\w+)['"]?\r?\n[\s\S]*?\r?\n\s*\1\b/g, '<<MSG>>')
    .replace(/(-m|--message)([\s=]+)(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g, '$1$2"<<MSG>>"');
}

export const isTsTarget = (filePath) =>
  /(^|\/)tests\/.*\.ts$/.test(normalizePath(filePath)) || /(^|\/)playwright\.config\.ts$/.test(normalizePath(filePath));
