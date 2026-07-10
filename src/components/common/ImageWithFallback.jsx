import { useState, useRef, useEffect } from "react";
import "./ImageWithFallback.css";

export default function ImageWithFallback({
  src,
  alt,
  fallbackIcon = "📷",
  className,
  loading = "lazy",
  ...props
}) {
  const [imageState, setImageState] = useState({
    src,
    hasError: false,
    isLoaded: false,
  });
  const [isInView, setIsInView] = useState(loading === "eager");
  const imgRef = useRef(null);

  const hasError = imageState.src === src && imageState.hasError;
  const isLoaded = imageState.src === src && imageState.isLoaded;
  const shouldRenderImage = loading === "eager" || isInView;

  useEffect(() => {
    if (loading === "eager") {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "50px" }
    );

    if (imgRef.current) {
      observer.observe(imgRef.current);
    }

    return () => observer.disconnect();
  }, [loading]);

  const handleError = () => {
    setImageState({ src, hasError: true, isLoaded: true });
  };

  const handleLoad = () => {
    setImageState({ src, hasError: false, isLoaded: true });
  };

  if (hasError || !src) {
    return (
      <div
        className={`image-fallback ${className || ""}`}
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : "true"}
        {...props}
      >
        <span className="fallback-icon" aria-hidden="true">{fallbackIcon}</span>
      </div>
    );
  }

  return (
    <div ref={imgRef} className={`image-wrapper ${className || ""}`} {...props}>
      {!isLoaded && (
        <div className={`image-placeholder ${className || ""}`}>
          <span className="placeholder-icon" aria-hidden="true">{fallbackIcon}</span>
        </div>
      )}
      {shouldRenderImage && (
        <img
          src={src}
          alt={alt}
          className={`${className || ""} ${isLoaded ? "image-loaded" : "image-loading"}`}
          onError={handleError}
          onLoad={handleLoad}
          loading={loading}
        />
      )}
    </div>
  );
}
