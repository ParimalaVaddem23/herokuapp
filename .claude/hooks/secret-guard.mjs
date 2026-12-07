import { basename } from 'node:path';
import { block, normalizePath, readInput, stripGitMessageContent } from './_lib.mjs';

const REASON =
  'Blocked by secret-guard: credentials must not enter the conversation. ' +
  'Ask the user to check or edit this file themselves. (.env.example is allowed.)';

function isProtectedFile(filePath) {
  const p = normalizePath(filePath);
  const name = basename(p);
  if (name === '.env.example') return false;
  if (name === '.env' || name.startsWith('.env.')) return true;
  return /(^|\/)atlassian-api\.local\.json$/.test(p);
}

// ".env" must start a token (not "process.env") and may carry a suffix such as ".env.local".
const BASH_ENV_REF = /(?:^|[\s"'=/\\])(\.env(?:\.[\w.-]+)?)(?![\w.-])/g;
const BASH_ATLASSIAN_REF = /atlassian-api\.local\.json/;

function bashReferencesSecret(command) {
  for (const match of command.matchAll(BASH_ENV_REF)) {
    if (match[1] !== '.env.example') return true;
  }
  return BASH_ATLASSIAN_REF.test(command);
}

const input = await readInput();
const { tool_name: tool, tool_input: args = {} } = input;

if (tool === 'Bash') {
  const command = stripGitMessageContent(String(args.command ?? ''));
  if (bashReferencesSecret(command)) block(REASON);
} else if (['Read', 'Edit', 'Write', 'MultiEdit', 'NotebookEdit', 'Grep'].includes(tool)) {
  const target = args.file_path ?? args.notebook_path ?? args.path ?? '';
  if (target && isProtectedFile(target)) block(REASON);
}

process.exit(0);
