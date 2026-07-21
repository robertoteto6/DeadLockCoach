import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";

const onlineState = vi.hoisted(() => ({ value: true }));

vi.mock("../../../api/deadlockApi", () => ({
  isOnline: () => onlineState.value,
}));

import OfflineIndicator from "../OfflineIndicator";

describe("OfflineIndicator", () => {
  beforeEach(() => {
    onlineState.value = true;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders nothing while online", () => {
    const { container } = render(<OfflineIndicator />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows offline banner when the browser goes offline", () => {
    render(<OfflineIndicator />);
    act(() => {
      onlineState.value = false;
      window.dispatchEvent(new Event("offline"));
    });
    expect(screen.getByText(/Sin conexión/i)).toBeInTheDocument();
  });

  it("shows reconnected banner briefly after coming back online", () => {
    onlineState.value = false;
    render(<OfflineIndicator />);
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    act(() => {
      onlineState.value = true;
      window.dispatchEvent(new Event("online"));
    });
    expect(screen.getByText(/Conexión restablecida/i)).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(screen.queryByText(/Conexión restablecida/i)).not.toBeInTheDocument();
  });
});
