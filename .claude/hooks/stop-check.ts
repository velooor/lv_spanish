#!/usr/bin/env node
// Stop: tests, docs and tests updated, limits, stage new files, rebuild. Logic: tools/repo/src/stopCheck.ts
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { realStopDeps, stopCheck } from '../../tools/repo/src/stopCheck.ts';

const root = resolve(import.meta.dirname, '..', '..');
let stdin = '';
try {
  stdin = readFileSync(0, 'utf8');
} catch {
  /* no stdin */
}
process.stdout.write(
  stopCheck(stdin, realStopDeps(root, join(import.meta.dirname, '.last-check'))),
);
