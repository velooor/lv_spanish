/** UserPromptSubmit hook logic (docs/WORKFLOW.md § Remember): "remember" goes into project files. */
const TRIGGER = /\b(remember|from now on|never again|always do)\b/i;

export const REMINDER =
  'The user asks to REMEMBER something. Save it in the project files in this answer, not only in AI memory: ' +
  'how to work on the code -> the root CLAUDE.md if it holds everywhere, else the CLAUDE.md of that folder; ' +
  'how the solution behaves -> the matching docs/ file (REQUIREMENTS, DESIGN, API, …); ' +
  'must happen automatically -> a hook in .claude/hooks/ + .claude/settings.json; allow a command -> permissions.allow. ' +
  'Add "(user\'s rule, YYYY-MM-DD)". End by telling the user in one line where it was saved.';

/** The hook's stdout for a raw stdin payload, or '' when the prompt is not a "remember". */
export const rememberOutput = (stdin: string): string => {
  let prompt: string;
  try {
    const input = JSON.parse(stdin || '{}') as { prompt?: unknown };
    prompt = typeof input.prompt === 'string' ? input.prompt : '';
  } catch {
    return '';
  }
  if (!TRIGGER.test(prompt)) return '';
  return JSON.stringify({
    hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: REMINDER },
  });
};
