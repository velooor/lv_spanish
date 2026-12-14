import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkDocLinks, checkTree, fsIo, treeFolders, type TreeIo } from './claudeTree.ts';

const REPO = resolve(import.meta.dirname, '../../..');

const fakeIo = (files: Record<string, string>, dirs: Record<string, string[]>): TreeIo => ({
  exists: (rel) => rel in files,
  read: (rel) => files[rel] ?? '',
  dirs: (rel) => dirs[rel] ?? [],
  mds: (rel) =>
    Object.keys(files)
      .filter((f) => f.startsWith(`${rel}/`) && !f.slice(rel.length + 1).includes('/'))
      .map((f) => f.slice(rel.length + 1)),
});
const local = (parent: string) => `# x\n\n> **CLAUDE tree** · parent: [root](${parent})\n`;

describe('CLAUDE tree', () => {
  it('holds for this repository', () => {
    expect(treeFolders(fsIo(REPO))).toContain('tools/repo');
    expect(checkTree(fsIo(REPO))).toEqual([]);
    expect(checkDocLinks(fsIo(REPO))).toEqual([]);
  });

  it('reports a doc that no other doc links to', () => {
    const io = fakeIo(
      {
        'CLAUDE.md': 'see docs/A.md',
        'docs/CLAUDE.md': 'index',
        'docs/A.md': 'see B.md and 0001-x.md',
        'docs/B.md': 'B.md talks about itself',
        'docs/C.md': 'orphan',
        'docs/adr/0001-x.md': 'adr',
        'docs/adr/0002-y.md': 'adr',
      },
      { docs: ['adr'] },
    );
    expect(checkDocLinks(io)).toEqual([
      'docs/C.md: no other doc links to it',
      'docs/adr/0002-y.md: no other doc links to it',
    ]);
  });

  it('reports missing files, broken links and long files', () => {
    const io = fakeIo(
      {
        'CLAUDE.md': '[docs](docs/CLAUDE.md)\n'.repeat(121),
        'docs/CLAUDE.md': local('../CLAUDE.md') + 'x\n'.repeat(80),
        'apps/a/CLAUDE.md': '# a\n\nno header\n',
      },
      { apps: ['a', 'b'] },
    );
    expect(checkTree(io)).toEqual([
      'CLAUDE.md is over 120 lines',
      'docs/CLAUDE.md is over 80 lines',
      'apps/a/CLAUDE.md: line 3 is not the CLAUDE tree line',
      'apps/a/CLAUDE.md: no link to the parent',
      'CLAUDE.md: no link to apps/a/CLAUDE.md',
      'apps/b/CLAUDE.md is missing',
    ]);
  });
});
