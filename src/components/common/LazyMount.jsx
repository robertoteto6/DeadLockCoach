import { useEffect, useRef, useState } from "react";
import "./LazyMount.css";

/**
 * Mounts children only when the placeholder approaches the viewport.
 * Useful for heavy dashboard widgets below the fold.
 */
export default function LazyMount({
  children,
  minHeight = 220,
  rootMargin = "240px 0px",
  force = false,
  className = "",
}) {
  const ref = useRef(null);
  const [intersected, setIntersected] = useState(false);
  const visible = force || intersected;

  useEffect(() => {
    if (force || intersected) return undefined;

    const node = ref.current;
    if (!node) return undefined;

    if (typeof IntersectionObserver === "undefined") {
      const id = setTimeout(() => setIntersected(true), 0);
      return () => clearTimeout(id);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setIntersected(true);
          observer.disconnect();
        }
      },
      { rootMargin, threshold: 0.01 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [force, intersected, rootMargin]);

  return (
    <div
      ref={ref}
      className={`lazy-mount ${visible ? "is-visible" : "is-pending"} ${className}`}
      style={visible ? undefined : { minHeight }}
    >
      {visible ? (
        children
      ) : (
        <div className="lazy-mount-placeholder" aria-hidden="true">
          <span className="lazy-mount-shimmer" />
        </div>
      )}
    </div>
  );
}
