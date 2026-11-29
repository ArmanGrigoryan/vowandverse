/** A generated stand-in for a photograph: gradients and simple shapes in the album's palette. The demo ships no real photos. */
export function Frame({ palette, tone, shape, label, className = "" }: { palette: string; tone: number; shape: "portrait" | "landscape" | "square"; label: string; className?: string }) {
  return (
    <div role="img" aria-label={label} className={`frame pal-${palette} tone-${tone} shape-${shape} ${className}`}>
      <i aria-hidden />
    </div>
  );
}
