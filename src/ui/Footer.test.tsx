import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { Footer } from './Footer';

test('frames the work as a collaboration between both names', () => {
  // Victor's wording. The 2017 line read "Created & Designed by"; the rebuild
  // is his alone but the visual identity it preserves was a genuine
  // collaboration, so the credit says collab rather than authorship.
  render(<Footer />);
  expect(screen.getByText(/a collab between/i)).toBeInTheDocument();
  expect(screen.getByText(/Victor Vuleau/)).toBeInTheDocument();
  expect(screen.getByText(/Kaan Beyhan/)).toBeInTheDocument();
});

test('each name links to that person own portfolio, with a protocol', () => {
  // The 2017 markup pointed BOTH names at www.kaanbeyhan.com, and neither
  // href had a protocol, so both resolved as relative paths and 404'd.
  render(<Footer />);
  const victor = screen.getByRole('link', { name: /Victor Vuleau/ });
  const kaan = screen.getByRole('link', { name: /Kaan Beyhan/ });

  expect(victor).toHaveAttribute('href', 'https://victorvuleau.com');
  expect(kaan).toHaveAttribute('href', 'https://www.kaanbeyhan.com');
  expect(victor.getAttribute('href')).not.toBe(kaan.getAttribute('href'));
});

test('Victor is named first, as the collaboration is framed', () => {
  render(<Footer />);
  const [first] = screen.getAllByRole('link');
  expect(first).toHaveTextContent(/Victor Vuleau/);
});

test('external links do not leak referrer or window access', () => {
  render(<Footer />);
  for (const link of screen.getAllByRole('link')) {
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
  }
});
