import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { normalizeApiData, useApi } from "../useApi";

describe("useApi", () => {
  it("normalizes preferred empty API arrays", () => {
    expect(normalizeApiData({ data: [], errors: [] })).toEqual([]);
    expect(normalizeApiData({ stats: [], meta: { total: 0 } })).toEqual([]);
  });

  it("stores successful fetch results after clearing request timers", async () => {
    const fetchFn = vi.fn(async () => [{ id: 1, name: "Pocket" }]);

    const { result } = renderHook(() => useApi(fetchFn, []));

    await waitFor(() => {
      expect(result.current.data).toEqual([{ id: 1, name: "Pocket" }]);
    });

    expect(result.current.loading).toBe(false);
    expect(fetchFn).toHaveBeenCalledWith({ signal: expect.any(AbortSignal), skipCache: false });
  });
});
