import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { MarkdownView, sanitizeMarkdownUrl } from '../src/components/MarkdownView';

describe('MarkdownView', () => {
  test('renders gfm tables checklists code blocks and sanitizes unsafe links', () => {
    const md = [
      '## Summary',
      '',
      '| File | Status |',
      '| --- | --- |',
      '| `a.ts` | Added |',
      '',
      '- [x] Done task',
      '- [ ] Pending task',
      '',
      '```ts',
      'const ok = true;',
      '```',
      '',
      '[Safe](https://example.com) [Bad](javascript:alert(1))',
      '',
      '<script>alert(1)</script>',
    ].join('\n');

    const { container } = render(<MarkdownView content={md} />);

    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText('a.ts')).toBeInTheDocument();
    expect(screen.getByText('Added')).toBeInTheDocument();

    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes).toHaveLength(2);
    expect(checkboxes[0]).toBeChecked();
    expect(checkboxes[1]).not.toBeChecked();
    expect(container.textContent).not.toContain('[x]');
    expect(container.textContent).not.toContain('[ ]');

    expect(screen.getByText('const ok = true;')).toBeInTheDocument();

    const safeLink = screen.getByRole('link', { name: 'Safe' });
    expect(safeLink).toHaveAttribute('href', 'https://example.com/');
    expect(safeLink).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.queryByRole('link', { name: 'Bad' })).not.toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();

    expect(sanitizeMarkdownUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeMarkdownUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeMarkdownUrl('//evil.example/x.png')).toBeNull();
    expect(sanitizeMarkdownUrl('/\\evil.example/x.png')).toBeNull();
    expect(sanitizeMarkdownUrl('mailto:user@example.com', { allowMailto: false })).toBeNull();
    expect(sanitizeMarkdownUrl('mailto:user@example.com')).toBe('mailto:user@example.com');
    expect(sanitizeMarkdownUrl('https://github.com/kamahir0/rv-code')).toBe(
      'https://github.com/kamahir0/rv-code',
    );
  });
});
