import { useInView } from "../hooks/useInView.js";

/**
 * Wrapper reveal-on-scroll dengan varian gerak yang seragam namun tidak monoton:
 * - "up"    : naik halus dengan sedikit scale & blur-clear (default)
 * - "head"  : header section (geser horizontal lembut + animasi garis bawah)
 * - "left"  : masuk dari kiri
 * - "right" : masuk dari kanan
 * - "zoom"  : kartu/panel membesar halus dari scale 0.94
 * - "clip"  : tirai editorial (clip-path reveal)
 */
export default function Reveal({
  children,
  className = "",
  delay = 0,
  variant = "up",
  threshold = 0.14,
  rootMargin = "0px",
  fast = false,
}) {
  const [ref, inView] = useInView(threshold, rootMargin);
  return (
    <div
      ref={ref}
      className={`reveal reveal--${variant} ${fast ? "reveal--fast" : ""} ${
        inView ? "visible" : ""
      } ${className}`}
      style={{ "--reveal-delay": `${delay}ms` }}
    >
      {children}
    </div>
  );
}
