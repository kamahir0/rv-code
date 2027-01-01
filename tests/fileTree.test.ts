import { describe, expect, test } from 'vitest';
import type { PrFile } from '../src/types/github';
import {
  buildNestedFileTree,
  collectExtensionCounts,
  filterFilesBySelectedExtensions,
  toggleSelectedExtension,
} from '../src/lib/fileTree';

function makeFile(filename: string): PrFile {
  return {
    sha: 'abc',
    filename,
    status: 'modified',
    additions: 1,
    deletions: 0,
    changes: 1,
  };
}

describe('fileTree utilities', () => {
  test('builds nested folder tree with compact single child folders', () => {
    const files = [
      makeFile('Assets/Scripts/Player/Move.cs'),
      makeFile('Assets/Scripts/Player/Jump.cs'),
      makeFile('README.md'),
    ];
    const tree = buildNestedFileTree(files, { compactFolders: true });
    expect(tree).toHaveLength(2);

    const folder = tree[0];
    expect(folder.kind).toBe('folder');
    if (folder.kind === 'folder') {
      expect(folder.name).toBe('Assets/Scripts/Player');
      expect(folder.allFilenames).toEqual([
        'Assets/Scripts/Player/Jump.cs',
        'Assets/Scripts/Player/Move.cs',
      ]);
      expect(folder.children).toHaveLength(2);
    }

    expect(tree[1].kind).toBe('file');
    expect(tree[1].name).toBe('README.md');
  });

  test('selects extensions with all default and restores all when cleared', () => {
    const files = [
      makeFile('Assets/Player.cs'),
      makeFile('Assets/Player.cs.meta'),
      makeFile('README.md'),
      makeFile('Assets/Scene.unity'),
    ];
    const counts = collectExtensionCounts(files);
    expect(counts.map((c) => c.ext)).toContain('.meta');

    // Default empty array represents "All"
    expect(filterFilesBySelectedExtensions(files, [])).toHaveLength(4);

    // Selecting .cs unchecks All and shows only .cs files
    let selected = toggleSelectedExtension([], '.cs');
    expect(selected).toEqual(['.cs']);
    expect(filterFilesBySelectedExtensions(files, selected).map((f) => f.filename)).toEqual([
      'Assets/Player.cs',
    ]);

    // Selecting .md adds .md alongside .cs
    selected = toggleSelectedExtension(selected, 'MD');
    expect(selected).toEqual(['.cs', '.md']);
    expect(filterFilesBySelectedExtensions(files, selected).map((f) => f.filename)).toEqual([
      'Assets/Player.cs',
      'README.md',
    ]);

    // Unchecking both automatically returns to empty array (All)
    selected = toggleSelectedExtension(selected, '.cs');
    expect(selected).toEqual(['.md']);
    selected = toggleSelectedExtension(selected, '.md');
    expect(selected).toEqual([]);
    expect(filterFilesBySelectedExtensions(files, selected)).toHaveLength(4);

    // Unnormalized / duplicate entries are deduplicated and removed cleanly
    expect(toggleSelectedExtension(['CS', '.cs'], '.cs')).toEqual([]);
  });
});
