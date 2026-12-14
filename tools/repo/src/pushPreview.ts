/**
 * PostToolUse (Bash) hook logic: after every `git push`, rebuild the web app and make sure the
 * local preview answers, then tell the user where to look (user's rule, 2026-12-14:
 * "at push time you deploy to localhost so I can check it"), and build + sync the Android project so
 * it is ready to Run in Android Studio (user's rule, 2026-12-14). docs/WORKFLOW.md §11.
 */
import { ensurePreview, type Run, type StopDeps } from './stopCheck.ts';

/** A real `git push`, not text that merely mentions it (quotes and here-docs removed). */
export const isPush = (command: string): boolean => {
  const bare = command
    .replace(/<<-?\s*'?(\w+)'?[\s\S]*?\n\1\b/g, '')
    .replace(/'[^']*'|"[^"]*"/g, '');
  return /(^|[;&|(\s])git\s+push\b/.test(bare);
};

/** Where Android Studio opens the project (relative to the repo root). */
export const ANDROID_DIR = 'apps/web/android';

const tail = (r: Run) => r.out.trim().split('\n').slice(-15).join('\n');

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
  const web =
    build.status === 0
      ? `Pushed. ${ensurePreview(d)} — check it there.`
      : `Pushed, but the web build for the local preview failed:\n${tail(build)}`;
  // The Android project, built and synced so Android Studio can Run it (user's rule, 2026-12-14).
  const android = d.run('npm', ['run', 'android', '--workspace', '@lvs/web'], 180_000);
  const message =
    android.status === 0
      ? `${web}\nAndroid synced: open ${ANDROID_DIR} in Android Studio and press Run.`
      : `${web}\nThe Android build failed:\n${tail(android)}`;
  return JSON.stringify({
    systemMessage: message,
    hookSpecificOutput: {
      hookEventName: 'PostToolUse',
      additionalContext: `${message} Tell the user the preview URL and the Android status.`,
    },
  });
};
