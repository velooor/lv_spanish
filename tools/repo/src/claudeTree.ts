/**
 * The CLAUDE tree (docs/WORKFLOW.md § CLAUDE tree): every code folder has a CLAUDE.md whose
 * line 3 links its parent, the parent links it back, and the files stay lean.
 * Checked by claudeTree.test.ts against the real repo (code and docs only, never data).
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';

/** Folders whose sub-folders are code units that each need a CLAUDE.md. */
export const UNIT_PARENTS = ['apps', 'packages', 'tools'] as const;
export const ROOT_MAX_LINES = 120;
export const LOCAL_MAX_LINES = 80;
export const HEADER = '> **CLAUDE tree**';

export interface TreeIo {
  exists: (rel: string) => boolean;
  read: (rel: string) => string;
  dirs: (rel: string) => string[];
  /** Markdown files directly in a folder (names only). */
  mds: (rel: string) => string[];
}

export const fsIo = (root: string): TreeIo => ({
  exists: (rel) => existsSync(join(root, rel)),
  read: (rel) => readFileSync(join(root, rel), 'utf8'),
  dirs: (rel) =>
    existsSync(join(root, rel))
      ? readdirSync(join(root, rel)).filter(
          (d) => !d.startsWith('.') && statSync(join(root, rel, d)).isDirectory(),
        )
      : [],
  mds: (rel) =>
    existsSync(join(root, rel))
      ? readdirSync(join(root, rel)).filter((f) => f.endsWith('.md'))
      : [],
});

/** Every doc in docs/ and docs/<sub>/, relative to the repo root. */
const allDocs = (io: TreeIo): string[] => [
  ...io.mds('docs').map((f) => `docs/${f}`),
  ...io.dirs('docs').flatMap((d) => io.mds(`docs/${d}`).map((f) => `docs/${d}/${f}`)),
];

/**
 * Every doc is referenced from at least one other doc or CLAUDE.md (user's rule, 2026-12-14):
 * its file name appears in another file's text. docs/CLAUDE.md is covered by the tree check.
 */
export const checkDocLinks = (io: TreeIo): string[] => {
  const docs = allDocs(io);
  const sources = [
    ...new Set([...docs, 'CLAUDE.md', ...treeFolders(io).map((d) => `${d}/CLAUDE.md`)]),
  ];
  const texts = new Map(sources.map((f) => [f, io.exists(f) ? io.read(f) : '']));
  return docs
    .filter((doc) => doc !== 'docs/CLAUDE.md')
    .filter((doc) => {
      const name = doc.split('/').pop() ?? doc;
      return ![...texts].some(([f, text]) => f !== doc && text.includes(name));
    })
    .map((doc) => `${doc}: no other doc links to it`);
};

/** Every folder that must carry a CLAUDE.md, relative to the repo root (root itself excluded). */
export const treeFolders = (io: TreeIo): string[] => [
  'docs',
  ...UNIT_PARENTS.flatMap((p) => io.dirs(p).map((d) => `${p}/${d}`)),
];

const linksTo = (text: string, fromDir: string, target: string): boolean => {
  const rel = posix.relative(fromDir, target) || 'CLAUDE.md';
  return text.includes(`](${rel})`);
};

export const checkTree = (io: TreeIo): string[] => {
  const problems: string[] = [];
  const root = io.read('CLAUDE.md');
  if (root.split('\n').length > ROOT_MAX_LINES)
    problems.push(`CLAUDE.md is over ${String(ROOT_MAX_LINES)} lines`);
  for (const dir of treeFolders(io)) {
    const file = `${dir}/CLAUDE.md`;
    if (!io.exists(file)) {
      problems.push(`${file} is missing`);
      continue;
    }
    const text = io.read(file);
    const lines = text.split('\n');
    if (!lines[2]?.startsWith(HEADER)) problems.push(`${file}: line 3 is not the CLAUDE tree line`);
    if (!linksTo(lines[2] ?? '', dir, 'CLAUDE.md')) problems.push(`${file}: no link to the parent`);
    if (!linksTo(root, '.', file)) problems.push(`CLAUDE.md: no link to ${file}`);
    if (lines.length > LOCAL_MAX_LINES)
      problems.push(`${file} is over ${String(LOCAL_MAX_LINES)} lines`);
  }
  return problems;
};
