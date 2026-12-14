import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Pins the automerge rules the user chose (docs/WORKFLOW.md § Automerge).
const FLOW = readFileSync(
  resolve(import.meta.dirname, '../../../.github/workflows/automerge.yml'),
  'utf8',
);

describe('automerge workflow', () => {
  it('runs when CI finishes and when the label is added', () => {
    expect(FLOW).toContain('workflows: [CI]');
    expect(FLOW).toContain('types: [labeled]');
  });

  it('merges only a labelled, non-draft PR whose latest commit passed CI', () => {
    expect(FLOW).toContain("github.event.workflow_run.conclusion == 'success'");
    expect(FLOW).toContain('index("automerge") != null');
    expect(FLOW).toContain('"$draft" = "true"');
    expect(FLOW).toContain('--commit "$sha"');
    expect(FLOW).toContain('"completed success"');
    expect(FLOW).toContain('-f sha="$sha"');
  });

  it('uses a merge commit and the user token, so the deploy on main still runs', () => {
    expect(FLOW).toContain('repos/$REPO/pulls/$pr/merge" -f merge_method=merge');
    expect(FLOW).not.toContain('gh pr merge');
    expect(FLOW).toContain('GH_TOKEN: ${{ secrets.AUTOMERGE_TOKEN }}');
    expect(FLOW).not.toContain('GITHUB_TOKEN }}');
  });

  it("names each step and prints GitHub's answer when the merge is refused", () => {
    for (const step of ['Finding the open PR', 'Reading PR #', 'Reading CI on', 'Merging PR #'])
      expect(FLOW).toContain(`echo "${step}`);
    expect(FLOW).toContain('echo "GitHub refused the merge: $out"');
  });

  it('keeps event values out of the script text', () => {
    const script = FLOW.slice(FLOW.indexOf('run: |'));
    expect(script).not.toContain('${{');
  });
});
