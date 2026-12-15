/**
 * PreToolUse hook logic: only the user labels a pull request `automerge` or merges it (user's
 * rule, 2026-12-13, after Claude labelled #23 on request). Claude is blocked even when asked,
 * and tells the user to add the label themselves. It also keeps every PR's base on main.
 */
export const REASON =
  "Only the user sets automerge or merges (user's rule, 2026-12-13). Don't add the label or merge, " +
  'even on request: tell the user the PR is ready and that they add `automerge` themselves.';

/**
 * The command as the shell runs it, without here-document bodies and quoted text, so a commit
 * message or a docs edit that only mentions these commands is not mistaken for running them.
 */
export const unquoted = (command: string): string =>
  command
    .replace(/<<-?\s*['"]?(\w+)['"]?[\s\S]*?\n\s*\1\b/g, '')
    .replace(/'[^']*'|"(?:\\.|[^"\\])*"/g, "''");

/** True for a shell command that would label a PR automerge or merge it. */
export const isMergeAction = (command: string): boolean => {
  const run = unquoted(command);
  const ghWrite = /\bgh\s+(pr\s+edit|issue\s+edit|api|label)\b/.test(run);
  return (
    /\bgh\s+pr\s+merge\b/.test(run) ||
    (/\bgh\s+api\b/.test(run) && /pulls\/\d+\/merge\b/.test(command)) ||
    (ghWrite &&
      /automerge/i.test(command) &&
      /(--add-label|\/labels\b|labels?\[\]|\bgh\s+label\b)/.test(command))
  );
};

export const BASE_REASON =
  "A pull request's base is always `main` (user's rule, 2026-12-15). Stacked PRs start their branch " +
  "from the previous PR's branch, but target `main`: a PR based on another branch merges into that " +
  'branch, and its work never reaches main (#13 and #14, 2026-12-15).';

/** True for `gh pr create` or `gh pr edit` that sets a base other than main. */
export const isOffMainBase = (command: string): boolean => {
  const run = command.replace(/<<-?\s*['"]?(\w+)['"]?[\s\S]*?\n\s*\1\b/g, '');
  if (!/\bgh\s+pr\s+(create|edit)\b/.test(unquoted(run))) return false;
  const base = /(?:--base|-B)[=\s]+['"]?([^\s'"]+)/.exec(run);
  return base !== null && base[1] !== 'main';
};

/** The hook's stdout for a raw stdin payload: a deny decision, or '' to let the call through. */
export const mergeGuardOutput = (stdin: string): string => {
  let command: string;
  try {
    const input = JSON.parse(stdin || '{}') as { tool_input?: { command?: unknown } };
    command = typeof input.tool_input?.command === 'string' ? input.tool_input.command : '';
  } catch {
    return '';
  }
  const reason = isMergeAction(command) ? REASON : isOffMainBase(command) ? BASE_REASON : '';
  if (!reason) return '';
  return JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: reason,
    },
  });
};
