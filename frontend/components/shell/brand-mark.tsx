import { cn } from "@/lib/utils"

/*
 * The MyStay ID logo: the chevron "M" mark and the "MyStay ID" wordmark, from
 * the supplied artwork in public/brand (logo*.svg = mark + words, mark*.svg =
 * the mark alone). Use these components; never redraw, stretch or recolour the
 * logo. The blue-and-ink file sits on light grounds, the white file on dark ones.
 */

const MARK_RATIO = 990.31 / 383
const LOGO_RATIO = 1059.23 / 149.02

type Ground = "auto" | "sidebar" | "light" | "dark"

/** Picks the artwork for the ground: "auto" follows dark mode, "sidebar" the sidebar theme. */
function Art({
  light,
  dark,
  ground,
  width,
  height,
  alt,
}: {
  light: string
  dark: string
  ground: Ground
  width: number
  height: number
  alt: string
}) {
  const one = (src: string, extra?: string) => (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      draggable={false}
      className={cn("block shrink-0 select-none", extra)}
      style={{ width, height }}
    />
  )
  if (ground === "light") return one(light)
  if (ground === "dark") return one(dark)
  const cls = ground === "sidebar" ? "brand-sidebar" : "brand-auto"
  return (
    <>
      {one(light, `${cls} brand-art-light`)}
      {one(dark, `${cls} brand-art-dark`)}
    </>
  )
}

/** The full logo (mark + "MyStay ID"), `height` in px. */
export function BrandLogo({
  height = 20,
  ground = "auto",
  className,
}: {
  height?: number
  ground?: Ground
  className?: string
}) {
  return (
    <span className={cn("flex shrink-0", className)}>
      <Art
        light="/brand/logo.svg"
        dark="/brand/logo-white.svg"
        ground={ground}
        height={height}
        width={Math.round(height * LOGO_RATIO)}
        alt="MyStay ID"
      />
    </span>
  )
}

/** The chevron mark alone, for tight spaces (collapsed sidebar). */
export function BrandSymbol({
  height = 16,
  ground = "auto",
  className,
}: {
  height?: number
  ground?: Ground
  className?: string
}) {
  return (
    <span className={cn("flex shrink-0", className)}>
      <Art
        light="/brand/mark.svg"
        dark="/brand/mark-white.svg"
        ground={ground}
        height={height}
        width={Math.round(height * MARK_RATIO)}
        alt="MyStay ID"
      />
    </span>
  )
}

/** The white mark as a mask (takes a bg-* colour; white by default), for icon tiles. */
export function BrandMark({
  size = 12,
  className,
}: {
  /** Height in px. */
  size?: number
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn("block shrink-0 bg-white", className)}
      style={{
        width: Math.round(size * MARK_RATIO),
        height: size,
        WebkitMask: "var(--mark) center/contain no-repeat",
        mask: "var(--mark) center/contain no-repeat",
      }}
    />
  )
}

/** The app icon: the white mark on the MyStay blue tile. */
export function BrandTile({
  size = 32,
  className,
}: {
  size?: number
  className?: string
}) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-[28%] bg-brand-blue shadow-sm",
        className
      )}
      style={{ width: size, height: size }}
    >
      <BrandMark size={Math.round((size * 0.72) / MARK_RATIO)} />
    </span>
  )
}
