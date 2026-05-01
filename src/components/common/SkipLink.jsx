import './SkipLink.css';

export default function SkipLink() {
  return (
    <>
      <a href="#main-content" className="skip-link">
        Saltar al contenido principal
      </a>
      <a href="#navigation" className="skip-link">
        Saltar a la navegación
      </a>
      <a href="#search" className="skip-link">
        Saltar a la búsqueda
      </a>
    </>
  );
}
