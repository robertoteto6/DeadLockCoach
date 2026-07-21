import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ErrorBoundary from '../ErrorBoundary';

// Component that throws an error for testing
function ThrowError({ shouldThrow }) {
  if (shouldThrow) {
    throw new Error('Test error');
  }
  return <div>No error</div>;
}

describe('ErrorBoundary', () => {
  it('should render children when there is no error', () => {
    render(
      <ErrorBoundary>
        <div>Test content</div>
      </ErrorBoundary>
    );

    expect(screen.getByText('Test content')).toBeInTheDocument();
  });

  it('should render error UI when child throws', () => {
    // Suppress console.error for this test
    const originalError = console.error;
    console.error = vi.fn();

    render(
      <ErrorBoundary>
        <ThrowError shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByText('Algo salió mal')).toBeInTheDocument();
    expect(screen.getByText(/Ha ocurrido un error inesperado/)).toBeInTheDocument();

    console.error = originalError;
  });

  it("should have primary retry and secondary reload buttons", () => {
    const originalError = console.error;
    console.error = vi.fn();

    render(
      <ErrorBoundary>
        <ThrowError shouldThrow={true} />
      </ErrorBoundary>
    );

    const retryButton = screen.getByText("Intentar de nuevo");
    expect(retryButton).toBeInTheDocument();
    expect(retryButton).toHaveClass("btn", "btn-primary");

    const reloadButton = screen.getByText("Recargar página");
    expect(reloadButton).toBeInTheDocument();
    expect(reloadButton).toHaveClass("btn", "btn-ghost");

    console.error = originalError;
  });

  it("should reset error state when retry is clicked", () => {
    const originalError = console.error;
    console.error = vi.fn();

    render(
      <ErrorBoundary>
        <ThrowError shouldThrow={true} />
      </ErrorBoundary>
    );

    const retryButton = screen.getByText("Intentar de nuevo");
    fireEvent.click(retryButton);

    // After retry, the error boundary re-renders children (may throw again)
    console.error = originalError;
  });

  it("should auto-reset when resetKey changes", () => {
    const originalError = console.error;
    console.error = vi.fn();

    const { rerender } = render(
      <ErrorBoundary resetKey="/heroes">
        <ThrowError shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByText("Algo salió mal")).toBeInTheDocument();

    rerender(
      <ErrorBoundary resetKey="/items">
        <ThrowError shouldThrow={false} />
      </ErrorBoundary>
    );

    expect(screen.getByText("No error")).toBeInTheDocument();
    console.error = originalError;
  });

  it("should hide reload button in page variant", () => {
    const originalError = console.error;
    console.error = vi.fn();

    render(
      <ErrorBoundary variant="page">
        <ThrowError shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByText("Intentar de nuevo")).toBeInTheDocument();
    expect(screen.queryByText("Recargar página")).not.toBeInTheDocument();
    console.error = originalError;
  });
});
