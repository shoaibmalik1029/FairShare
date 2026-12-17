/**
 * Wraps a list item in a CSS-grid row transition that smoothly collapses height & opacity on delete.
 */
export default function CollapsibleItem({ collapsing = false, children }) {
  return (
    <div className={`collapse-grid ${collapsing ? 'collapsing' : ''}`}>
      <div className="collapse-inner">{children}</div>
    </div>
  );
}
