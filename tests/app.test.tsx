import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { App } from '../src/App';

describe('DiffCode app', () => {
  test('renders initial app title', () => {
    render(<App />);
    expect(screen.getByText('DiffCode')).toBeInTheDocument();
  });
});
