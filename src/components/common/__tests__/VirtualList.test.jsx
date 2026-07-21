import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import VirtualList from "../VirtualList";

describe("VirtualList", () => {
  it("shows empty message when there are no items", () => {
    render(<VirtualList items={[]} renderItem={() => null} emptyMessage="Vacío" />);
    expect(screen.getByText("Vacío")).toBeInTheDocument();
  });

  it("renders visible rows and responds to scroll", () => {
    const items = Array.from({ length: 40 }, (_, i) => ({ id: i, name: `Item ${i}` }));
    render(
      <VirtualList
        items={items}
        itemHeight={40}
        height={160}
        getItemKey={(item) => item.id}
        renderItem={(item) => <span>{item.name}</span>}
      />
    );

    expect(screen.getByText("Item 0")).toBeInTheDocument();
    expect(screen.queryByText("Item 30")).not.toBeInTheDocument();

    const list = screen.getByRole("list");
    Object.defineProperty(list, "scrollTop", { value: 800, writable: true });
    fireEvent.scroll(list);
    // After scrolling deep, early items leave the window
    expect(screen.queryByText("Item 0")).not.toBeInTheDocument();
  });

  it("invokes renderItem for each visible entry", () => {
    const renderItem = vi.fn((item) => <span>{item}</span>);
    render(
      <VirtualList
        items={["a", "b", "c"]}
        itemHeight={50}
        height={200}
        renderItem={renderItem}
      />
    );
    expect(renderItem).toHaveBeenCalled();
    expect(screen.getByText("a")).toBeInTheDocument();
  });
});
