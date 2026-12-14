/**
 * PreToolUse hook logic: only the user labels a pull request `automerge` or merges it (user's
 * rule, 2026-12-13, after Claude labelled #23 on request). Claude is blocked even when asked,
 * and tells the user to add the label themselves.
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

/** The hook's stdout for a raw stdin payload: a deny decision, or '' to let the call through. */
export const mergeGuardOutput = (stdin: string): string => {
  let command: string;
  try {
    const input = JSON.parse(stdin || '{}') as { tool_input?: { command?: unknown } };
    command = typeof input.tool_input?.command === 'string' ? input.tool_input.command : '';
  } catch {
    return '';
  }
  if (!isMergeAction(command)) return '';
  return JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: REASON,
    },
  });
};
