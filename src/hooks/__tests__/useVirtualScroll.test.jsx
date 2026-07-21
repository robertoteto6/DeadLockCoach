import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useVirtualScroll } from "../useVirtualScroll";

describe("useVirtualScroll", () => {
  it("returns empty visible items for empty lists", () => {
    const { result } = renderHook(() =>
      useVirtualScroll([], { itemHeight: 50, containerHeight: 200 })
    );
    expect(result.current.visibleItems).toEqual([]);
    expect(result.current.totalHeight).toBe(0);
  });

  it("computes total height and visible window", () => {
    const items = Array.from({ length: 100 }, (_, i) => ({ id: i }));
    const { result } = renderHook(() =>
      useVirtualScroll(items, { itemHeight: 50, containerHeight: 200, overscan: 1 })
    );

    expect(result.current.totalHeight).toBe(5000);
    expect(result.current.startIndex).toBe(0);
    expect(result.current.visibleItems.length).toBeGreaterThan(0);
    expect(result.current.visibleItems[0].index).toBe(0);
  });

  it("updates visible window on scroll", () => {
    const items = Array.from({ length: 100 }, (_, i) => ({ id: i }));
    const { result } = renderHook(() =>
      useVirtualScroll(items, { itemHeight: 50, containerHeight: 200, overscan: 0 })
    );

    act(() => {
      result.current.onScroll({
        currentTarget: { scrollTop: 500 },
      });
    });

    expect(result.current.scrollTop).toBe(500);
    expect(result.current.startIndex).toBe(10);
    expect(result.current.visibleItems[0].index).toBe(10);
  });
});
