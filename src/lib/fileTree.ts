import type { PrFile } from '../types/github';

export interface FolderTreeNode {
  kind: 'folder';
  path: string;
  name: string;
  children: TreeNode[];
  allFilenames: string[];
}

export interface FileTreeNode {
  kind: 'file';
  path: string;
  name: string;
  file: PrFile;
}

export type TreeNode = FolderTreeNode | FileTreeNode;

export function getFileExtension(filename: string): string {
  const base = filename.split('/').pop() ?? filename;
  const dotIdx = base.lastIndexOf('.');
  if (dotIdx <= 0) return '';
  return base.slice(dotIdx).toLowerCase();
}

export function normalizeExtension(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  const withDot = trimmed.startsWith('.') ? trimmed : `.${trimmed}`;
  if (!/^\.[a-z0-9_+-]+$/.test(withDot)) return null;
  return withDot;
}

export function collectExtensionCounts(files: PrFile[]): Array<{ ext: string; count: number }> {
  const counts = new Map<string, number>();
  for (const file of files) {
    const ext = getFileExtension(file.filename);
    if (!ext) continue;
    counts.set(ext, (counts.get(ext) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([ext, count]) => ({ ext, count }))
    .sort((a, b) => b.count - a.count || a.ext.localeCompare(b.ext));
}

/**
 * All 既定＋複数選択チェックボックス式の拡張子フィルタ状態を切り替える。
 * 個別選択で All が外れ、すべて外すと空配列（＝All）へ自動で戻る。
 * 経緯: redesign-workbench-chrome-and-filters / テスト: selects extensions with all default and restores all when cleared
 */
export function toggleSelectedExtension(current: string[], rawExt: string): string[] {
  const ext = normalizeExtension(rawExt);
  if (!ext) return current;
  const unique = [
    ...new Set(
      current
        .map((item) => normalizeExtension(item))
        .filter((item): item is string => item !== null),
    ),
  ];
  if (unique.includes(ext)) {
    return unique.filter((item) => item !== ext);
  }
  return [...unique, ext];
}

/**
 * 選択された拡張子（空配列＝All）に一致するファイルだけを残す。
 * 経緯: redesign-workbench-chrome-and-filters / テスト: selects extensions with all default and restores all when cleared
 */
export function filterFilesBySelectedExtensions(files: PrFile[], selected: string[]): PrFile[] {
  const normalized = new Set(
    selected.map((e) => normalizeExtension(e)).filter((e): e is string => e !== null),
  );
  if (normalized.size === 0) return files;
  return files.filter((file) => normalized.has(getFileExtension(file.filename)));
}

interface MutableFolder {
  name: string;
  path: string;
  folders: Map<string, MutableFolder>;
  files: FileTreeNode[];
}

function finalizeFolder(folder: MutableFolder, compactFolders: boolean): FolderTreeNode {
  let current = folder;
  let displayName = folder.name;
  let displayPath = folder.path;

  if (compactFolders) {
    while (current.folders.size === 1 && current.files.length === 0) {
      const onlyChild = [...current.folders.values()][0];
      displayName = `${displayName}/${onlyChild.name}`;
      displayPath = onlyChild.path;
      current = onlyChild;
    }
  }

  const childFolders = [...current.folders.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((sub) => finalizeFolder(sub, compactFolders));
  const childFiles = [...current.files].sort((a, b) => a.name.localeCompare(b.name));
  const children: TreeNode[] = [...childFolders, ...childFiles];

  const allFilenames: string[] = [];
  for (const child of children) {
    if (child.kind === 'folder') {
      allFilenames.push(...child.allFilenames);
    } else {
      allFilenames.push(child.file.filename);
    }
  }

  return {
    kind: 'folder',
    path: displayPath,
    name: displayName,
    children,
    allFilenames,
  };
}

export function buildNestedFileTree(
  files: PrFile[],
  options?: { compactFolders?: boolean },
): TreeNode[] {
  const compactFolders = options?.compactFolders ?? true;
  const root: MutableFolder = {
    name: '',
    path: '',
    folders: new Map(),
    files: [],
  };

  for (const file of files) {
    const parts = file.filename.split('/').filter(Boolean);
    const name = parts.pop() ?? file.filename;
    let node = root;
    let currentPath = '';
    for (const seg of parts) {
      currentPath = currentPath ? `${currentPath}/${seg}` : seg;
      let next = node.folders.get(seg);
      if (!next) {
        next = { name: seg, path: currentPath, folders: new Map(), files: [] };
        node.folders.set(seg, next);
      }
      node = next;
    }
    node.files.push({
      kind: 'file',
      path: file.filename,
      name,
      file,
    });
  }

  const folders = [...root.folders.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((f) => finalizeFolder(f, compactFolders));
  const topFiles = [...root.files].sort((a, b) => a.name.localeCompare(b.name));
  return [...folders, ...topFiles];
}
