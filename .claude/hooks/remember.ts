#!/usr/bin/env node
// UserPromptSubmit: a "remember" request must be saved in project files. Logic: tools/repo/src/remember.ts
import { readFileSync } from 'node:fs';
import { rememberOutput } from '../../tools/repo/src/remember.ts';

process.stdout.write(rememberOutput(readFileSync(0, 'utf8')));
