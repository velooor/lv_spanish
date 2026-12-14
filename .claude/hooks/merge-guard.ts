#!/usr/bin/env node
// PreToolUse (Bash): only the user sets automerge or merges. Logic: tools/repo/src/mergeGuard.ts
import { readFileSync } from 'node:fs';
import { mergeGuardOutput } from '../../tools/repo/src/mergeGuard.ts';

process.stdout.write(mergeGuardOutput(readFileSync(0, 'utf8')));
