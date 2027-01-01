import { render } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { FileIcon, resolveFileIcon, resolveFileIconKind } from '../src/components/FileIcon';

describe('FileIcon', () => {
  test('maps unity common and fallback file icons', () => {
    // Seti built-in icons (matches VS Code)
    expect(resolveFileIcon('src/lib/themeCatalog.ts')).toMatchObject({ source: 'seti', kind: 'typescript' });
    expect(resolveFileIcon('src/App.tsx')).toMatchObject({ source: 'seti', kind: 'react' });
    expect(resolveFileIcon('Assets/Scripts/Player.cs')).toMatchObject({ source: 'seti', kind: 'c-sharp' });
    expect(resolveFileIcon('package.json')).toMatchObject({ source: 'seti', kind: 'npm' });
    expect(resolveFileIcon('package-lock.json')).toMatchObject({ source: 'seti', kind: 'npm' });
    expect(resolveFileIcon('Dockerfile')).toMatchObject({ source: 'seti', kind: 'docker' });
    expect(resolveFileIcon('.gitignore')).toMatchObject({ source: 'seti', kind: 'git' });
    expect(resolveFileIcon('README.md').source).toBe('seti');
    expect(resolveFileIconKind('docs/notes.unknownext')).toBe('generic');
    // Prototype property names must not crash icon lookup
    expect(resolveFileIconKind('constructor')).toBe('generic');
    expect(resolveFileIconKind('toString')).toBe('generic');

    // Unity-specific SVG fallbacks (not covered by Seti)
    expect(resolveFileIcon('Assets/Scenes/Main.unity')).toMatchObject({ source: 'unity-svg', kind: 'unity-scene' });
    expect(resolveFileIcon('Assets/Prefabs/Hero.prefab')).toMatchObject({ source: 'unity-svg', kind: 'unity-prefab' });
    expect(resolveFileIcon('Assets/Materials/Water.mat')).toMatchObject({ source: 'unity-svg', kind: 'unity-material' });
    expect(resolveFileIcon('Assets/Shaders/Toon.shader')).toMatchObject({ source: 'unity-svg', kind: 'shader' });
    expect(resolveFileIcon('Assets/Scripts/Player.cs.meta')).toMatchObject({ source: 'unity-svg', kind: 'unity-meta' });
    expect(resolveFileIcon('Assets/Data/Config.asset')).toMatchObject({ source: 'unity-svg', kind: 'unity-asset' });

    const { container: unityContainer } = render(<FileIcon filename="Assets/Prefabs/Hero.prefab" size={14} />);
    expect(unityContainer.querySelector('svg')).toHaveAttribute('data-icon-kind', 'unity-prefab');

    const { container: tsContainer } = render(<FileIcon filename="src/index.ts" size={15} />);
    const setiSpan = tsContainer.querySelector('.dc-seti-icon');
    expect(setiSpan).toHaveAttribute('data-icon-kind', 'typescript');
    expect(setiSpan).toHaveAttribute('data-icon-source', 'seti');
  });
});
