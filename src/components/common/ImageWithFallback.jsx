import { useState, useRef, useEffect } from 'react';
import './ImageWithFallback.css';

export default function ImageWithFallback({ src, alt, fallbackIcon = '📷', className, loading = 'lazy', ...props }) {
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isInView, setIsInView] = useState(loading === 'eager');
  const imgRef = useRef(null);

  useEffect(() => {
    if (loading === 'eager') {
      setIsInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '50px' }
    );

    if (imgRef.current) {
      observer.observe(imgRef.current);
    }

    return () => observer.disconnect();
  }, [loading]);

  const handleError = () => {
    setHasError(true);
    setIsLoaded(true);
  };

  const handleLoad = () => {
    setIsLoaded(true);
  };

  if (hasError || !src) {
    return (
      <div className={`image-fallback ${className || ''}`} {...props}>
        <span className="fallback-icon">{fallbackIcon}</span>
      </div>
    );
  }

  return (
    <div ref={imgRef} className={`image-wrapper ${className || ''}`} {...props}>
      {!isLoaded && (
        <div className={`image-placeholder ${className || ''}`}>
          <span className="placeholder-icon">{fallbackIcon}</span>
        </div>
      )}
      {isInView && (
        <img 
          src={src} 
          alt={alt} 
          className={`${className || ''} ${isLoaded ? 'image-loaded' : 'image-loading'}`}
          onError={handleError}
          onLoad={handleLoad}
          loading={loading}
          style={{ display: isLoaded ? 'block' : 'none' }}
        />
      )}
    </div>
  );
}
