/**
 * The credit, in Victor's words: the rebuild is his, but the visual identity
 * it preserves came out of a genuine collaboration, so the line names the
 * collaboration rather than claiming authorship (spec §1).
 *
 * Two bugs in the 2017 markup are fixed here. Both names linked to
 * www.kaanbeyhan.com, so one credit pointed at the wrong person's site, and
 * neither href carried a protocol — meaning both resolved as relative paths
 * and 404'd rather than going anywhere at all.
 */
export function Footer() {
  return (
    <div className="footer">
      a collab between{' '}
      <a href="https://victorvuleau.com" target="_blank" rel="noopener noreferrer">
        Victor Vuleau
      </a>{' '}
      &amp;{' '}
      <a href="https://www.kaanbeyhan.com" target="_blank" rel="noopener noreferrer">
        Kaan Beyhan
      </a>
    </div>
  );
}
