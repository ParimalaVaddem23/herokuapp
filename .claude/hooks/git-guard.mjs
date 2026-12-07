import { PROTECTED_BRANCHES, block, currentBranch, readInput, stripGitMessageContent, warn } from './_lib.mjs';

const COMMIT_TITLE = /^(feat|fix|docs|test|chore|refactor|style|perf|build|ci|revert)(\([\w./-]+\))?!?: .+ \[BOOK-\d+\]$/;

const input = await readInput();
if (input.tool_name !== 'Bash') process.exit(0);

// Raw command is kept for commit-title extraction; flag/branch checks scan the message-stripped
// version so prose in a commit message (e.g. mentioning "--force" or ".env") can't trigger them.
const command = String(input.tool_input?.command ?? '');
const flagsCommand = stripGitMessageContent(command);
const hasGit = (sub) => new RegExp(`\\bgit\\s+(?:-\\S+\\s+)*${sub}\\b`).test(flagsCommand);
const isCommit = hasGit('commit');
const isPush = hasGit('push');
const isAdd = hasGit('add');

if (/--no-verify\b|--no-gpg-sign\b|commit\.gpgsign=false/.test(flagsCommand)) {
  block('Blocked by git-guard: never skip hooks or signing (--no-verify, --no-gpg-sign). Fix the underlying failure instead.');
}

if (isPush && /\bgit\s+push\b[^&|;\n]*(\s--force\b|\s-[a-zA-Z]*f[a-zA-Z]*\b|\s\+\S)/.test(flagsCommand)) {
  block('Blocked by git-guard: force-push is not allowed. Ask the user if a rewrite is really needed.');
}

if (isAdd && /\bgit\s+add\b[^&|;\n]*(\s--force\b|\s-[a-zA-Z]*f[a-zA-Z]*\b)/.test(flagsCommand)) {
  block('Blocked by git-guard: never stage ignored files (no `git add -f`).');
}

if (isPush && /\bgit\s+push\b[^&|;\n]*[\s:](main|master|develop)\b/.test(flagsCommand)) {
  block('Blocked by git-guard: do not push to main, master or develop. Push the feature branch instead.');
}

// A compound command that first creates a branch is judged on the new branch, not the current one.
const createsBranch = /\b(checkout\s+-[bB]|switch\s+-c)\b/.test(flagsCommand);
if ((isCommit || isPush) && !createsBranch) {
  const branch = currentBranch(input.cwd);
  if (PROTECTED_BRANCHES.includes(branch)) {
    block(
      `Blocked by git-guard: you are on '${branch}'. Create a feature branch named <TICKET>-<short-description> before committing or pushing.`,
    );
  }
}

if (isCommit) {
  const heredoc = command.match(/<<-?\s*['"]?(\w+)['"]?\r?\n([\s\S]*?)\r?\n\s*\1\b/);
  const inline = command.match(/(?:-m|--message)[\s=]+(?:"([^"]*)"|'([^']*)')/);
  const message = heredoc?.[2] ?? inline?.[1] ?? inline?.[2];
  const title = message?.split('\n').find((line) => line.trim())?.trim();
  if (title) {
    const problems = [];
    if (!COMMIT_TITLE.test(title)) problems.push('expected `<type>(<scope>): <summary> [BOOK-<n>]`');
    if (title.length >= 72) problems.push(`title is ${title.length} characters, must be under 72`);
    if (problems.length) warn(`git-guard: commit title "${title}" -- ${problems.join('; ')}.`);
  }
}

process.exit(0);
