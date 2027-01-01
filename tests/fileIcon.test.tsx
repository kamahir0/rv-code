import { render } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { FileIcon, resolveFileIconKind } from '../src/components/FileIcon';

describe('FileIcon', () => {
  test('maps unity common and fallback file icons', () => {
    expect(resolveFileIconKind('Assets/Scripts/Player.cs')).toBe('csharp');
    expect(resolveFileIconKind('Assets/Scenes/Main.unity')).toBe('unity-scene');
    expect(resolveFileIconKind('Assets/Prefabs/Hero.prefab')).toBe('unity-prefab');
    expect(resolveFileIconKind('Assets/Materials/Water.mat')).toBe('unity-material');
    expect(resolveFileIconKind('Assets/Shaders/Toon.shader')).toBe('shader');
    expect(resolveFileIconKind('Assets/Scripts/Player.cs.meta')).toBe('unity-meta');
    expect(resolveFileIconKind('Assets/Data/Config.asset')).toBe('unity-asset');
    expect(resolveFileIconKind('src/App.tsx')).toBe('react');
    expect(resolveFileIconKind('src/lib/themeCatalog.ts')).toBe('typescript');
    expect(resolveFileIconKind('package-lock.json')).toBe('lock');
    expect(resolveFileIconKind('Dockerfile')).toBe('docker');
    expect(resolveFileIconKind('.gitignore')).toBe('git');
    expect(resolveFileIconKind('docs/notes.unknownext')).toBe('generic');

    const { container } = render(<FileIcon filename="Assets/Prefabs/Hero.prefab" size={14} />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('data-icon-kind', 'unity-prefab');
  });
});
