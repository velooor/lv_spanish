#!/usr/bin/env node
// PostToolUse (Bash): after `git push`, rebuild and keep the local preview up. Logic: tools/repo/src/pushPreview.ts
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { realStopDeps } from '../../tools/repo/src/stopCheck.ts';
import { pushPreview } from '../../tools/repo/src/pushPreview.ts';

const root = resolve(import.meta.dirname, '..', '..');
process.stdout.write(
  pushPreview(
    readFileSync(0, 'utf8'),
    realStopDeps(root, join(import.meta.dirname, '.last-check')),
  ),
);
