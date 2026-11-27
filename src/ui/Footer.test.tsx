import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { Footer } from './Footer';

test('credits both original creators', () => {
  // spec §1: the 2017 visual identity was a genuine collaboration and the
  // credit is kept.
  render(<Footer />);
  expect(screen.getByText(/Kaan Beyhan/)).toBeInTheDocument();
  expect(screen.getByText(/Victor Vulovic/)).toBeInTheDocument();
});

test('each credit links to its own site, with a protocol', () => {
  // The 2017 markup pointed BOTH names at www.kaanbeyhan.com, and neither
  // href had a protocol, so both resolved as relative paths and 404'd.
  render(<Footer />);
  const kaan = screen.getByRole('link', { name: /Kaan Beyhan/ });
  const victor = screen.getByRole('link', { name: /Victor Vulovic/ });

  expect(kaan).toHaveAttribute('href', 'https://www.kaanbeyhan.com');
  expect(victor).toHaveAttribute('href', 'https://victorvuleau.com');
  expect(kaan.getAttribute('href')).not.toBe(victor.getAttribute('href'));
});

test('external links do not leak referrer or window access', () => {
  render(<Footer />);
  for (const link of screen.getAllByRole('link')) {
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
  }
});
