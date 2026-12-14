/**
 * PostToolUse (Bash) hook logic: after every `git push`, rebuild the web app and make sure the
 * local preview answers, then tell the user where to look (user's rule, 2026-12-14:
 * "at push time you deploy to localhost so I can check it"). docs/WORKFLOW.md §11.
 */
import { ensurePreview, type StopDeps } from './stopCheck.ts';

/** A real `git push`, not text that merely mentions it (quotes and here-docs removed). */
export const isPush = (command: string): boolean => {
  const bare = command
    .replace(/<<-?\s*'?(\w+)'?[\s\S]*?\n\1\b/g, '')
    .replace(/'[^']*'|"[^"]*"/g, '');
  return /(^|[;&|(\s])git\s+push\b/.test(bare);
};

export const pushPreview = (stdin: string, d: Pick<StopDeps, 'run' | 'start'>): string => {
  let command: string;
  try {
    command =
      (JSON.parse(stdin) as { tool_input?: { command?: string } }).tool_input?.command ?? '';
  } catch {
    return '';
  }
  if (!isPush(command)) return '';
  const build = d.run('npm', ['run', 'build', '--workspace', '@lvs/web'], 120_000);
  const message =
    build.status === 0
      ? `Pushed. ${ensurePreview(d)} — check it there.`
      : `Pushed, but the web build for the local preview failed:\n${build.out.trim().split('\n').slice(-15).join('\n')}`;
  return JSON.stringify({
    systemMessage: message,
    hookSpecificOutput: {
      hookEventName: 'PostToolUse',
      additionalContext: `${message} Tell the user this URL.`,
    },
  });
};
