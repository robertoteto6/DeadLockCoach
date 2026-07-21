import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import LazyMount from "../LazyMount";

describe("LazyMount", () => {
  let observerCallback;

  beforeEach(() => {
    observerCallback = null;
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(cb) {
          observerCallback = cb;
        }
        observe() {}
        disconnect() {}
        unobserve() {}
      }
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows placeholder until intersecting", () => {
    render(
      <LazyMount minHeight={120}>
        <div>Contenido pesado</div>
      </LazyMount>
    );
    expect(screen.queryByText("Contenido pesado")).not.toBeInTheDocument();
  });

  it("mounts children when forced", () => {
    render(
      <LazyMount force>
        <div>Visible ya</div>
      </LazyMount>
    );
    expect(screen.getByText("Visible ya")).toBeInTheDocument();
  });

  it("mounts children after intersection", () => {
    render(
      <LazyMount>
        <div>Aparece al scroll</div>
      </LazyMount>
    );

    act(() => {
      observerCallback?.([{ isIntersecting: true }]);
    });

    expect(screen.getByText("Aparece al scroll")).toBeInTheDocument();
  });
});
