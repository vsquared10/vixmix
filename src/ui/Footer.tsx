/**
 * The original credit, kept deliberately (spec §1): the 2017 visual identity
 * was a genuine collaboration, and the rebuild preserves that design.
 *
 * Two bugs in the 2017 markup are fixed here. Both names linked to
 * www.kaanbeyhan.com, so one credit pointed at the wrong person's site, and
 * neither href carried a protocol — meaning both resolved as relative paths
 * and 404'd rather than going anywhere at all.
 */
export function Footer() {
  return (
    <div className="footer">
      Created &amp; Designed by{' '}
      <a href="https://www.kaanbeyhan.com" target="_blank" rel="noopener noreferrer">
        Kaan Beyhan
      </a>{' '}
      &amp;{' '}
      <a href="https://victorvuleau.com" target="_blank" rel="noopener noreferrer">
        Victor Vulovic
      </a>
    </div>
  );
}
