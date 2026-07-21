import { useVirtualScroll } from "../../hooks/useVirtualScroll";
import "./VirtualList.css";

/**
 * Lightweight virtualized list for fixed-row-height content.
 *
 * @param {object} props
 * @param {Array} props.items
 * @param {(item: any, index: number) => React.ReactNode} props.renderItem
 * @param {number} [props.itemHeight=56]
 * @param {number} [props.height=420]
 * @param {string} [props.className]
 * @param {string} [props.emptyMessage]
 * @param {string} [props.ariaLabel]
 */
export default function VirtualList({
  items,
  renderItem,
  itemHeight = 56,
  height = 420,
  className = "",
  emptyMessage = "No hay resultados",
  ariaLabel = "Lista virtualizada",
  getItemKey,
}) {
  const list = Array.isArray(items) ? items : [];
  const { containerRef, visibleItems, totalHeight, onScroll } = useVirtualScroll(list, {
    itemHeight,
    containerHeight: height,
  });

  if (list.length === 0) {
    return (
      <div className={`virtual-list-empty ${className}`} role="status">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`virtual-list ${className}`}
      style={{ height }}
      onScroll={onScroll}
      role="list"
      aria-label={ariaLabel}
      aria-rowcount={list.length}
    >
      <div className="virtual-list-spacer" style={{ height: totalHeight }}>
        {visibleItems.map(({ item, index, offsetY }) => {
          const key =
            typeof getItemKey === "function"
              ? getItemKey(item, index)
              : item?.id ?? item?.hero_id ?? index;
          return (
            <div
              key={key}
              className="virtual-list-row"
              role="listitem"
              style={{
                height: itemHeight,
                transform: `translateY(${offsetY}px)`,
              }}
            >
              {renderItem(item, index)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
