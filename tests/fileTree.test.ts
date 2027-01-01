import { describe, expect, test } from 'vitest';
import type { PrFile } from '../src/types/github';
import {
  buildNestedFileTree,
  collectExtensionCounts,
  filterFilesByExcludedExtensions,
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

  test('filters files by excluded extensions such as unity meta', () => {
    const files = [
      makeFile('Assets/Player.cs'),
      makeFile('Assets/Player.cs.meta'),
      makeFile('Assets/Scene.unity'),
      makeFile('Assets/Scene.unity.META'),
      makeFile('Makefile'),
    ];
    const counts = collectExtensionCounts(files);
    expect(counts[0]).toEqual({ ext: '.meta', count: 2 });

    const filtered = filterFilesByExcludedExtensions(files, ['.meta']);
    expect(filtered.map((f) => f.filename)).toEqual([
      'Assets/Player.cs',
      'Assets/Scene.unity',
      'Makefile',
    ]);

    const filteredNoDot = filterFilesByExcludedExtensions(files, ['META']);
    expect(filteredNoDot).toHaveLength(3);
  });
});
