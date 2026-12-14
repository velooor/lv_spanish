import { readFileSync } from 'node:fs';

/**
 * pre-push: `main` changes only through merged pull requests (GitHub can't enforce branch
 * rules on this private repo's plan). Git passes one line per ref on stdin:
 * `<local ref> <local sha> <remote ref> <remote sha>`. Pushes and deletions of main are refused.
 */
export const PROTECTED = ['refs/heads/main'];

export const blockedRefs = (stdin: string): string[] =>
  stdin
    .split('\n')
    .map((line) => line.trim().split(/\s+/)[2])
    .filter((ref): ref is string => ref !== undefined && PROTECTED.includes(ref));

export const main = (stdin: string, log: (msg: string) => void = console.error): number => {
  const blocked = blockedRefs(stdin);
  if (blocked.length === 0) return 0;
  log(
    `pre-push: ${blocked.join(', ')} is protected. Push a branch and merge it with a pull request.`,
  );
  return 1;
};

if (import.meta.main) process.exitCode = main(readFileSync(0, 'utf8'));
