import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import useExternalSearchParams from "../useExternalSearchParams";

describe("useExternalSearchParams", () => {
  it("does not notify on the initial query string", () => {
    const onExternalChange = vi.fn();
    renderHook(() => useExternalSearchParams(new URLSearchParams("q=haze"), onExternalChange));
    expect(onExternalChange).not.toHaveBeenCalled();
  });

  it("notifies when the query string changes from outside", () => {
    const onExternalChange = vi.fn();
    const { rerender } = renderHook(
      ({ params }) => useExternalSearchParams(params, onExternalChange),
      { initialProps: { params: new URLSearchParams("q=haze") } }
    );

    const next = new URLSearchParams("q=lash");
    rerender({ params: next });

    expect(onExternalChange).toHaveBeenCalledTimes(1);
    expect(onExternalChange.mock.calls[0][0].get("q")).toBe("lash");
  });

  it("ignores a write that was marked beforehand", () => {
    const onExternalChange = vi.fn();
    const { result, rerender } = renderHook(
      ({ params }) => useExternalSearchParams(params, onExternalChange),
      { initialProps: { params: new URLSearchParams("q=haze") } }
    );

    result.current("q=lash");
    rerender({ params: new URLSearchParams("q=lash") });

    expect(onExternalChange).not.toHaveBeenCalled();
  });
});
