import { useCallback, useEffect, useRef, useState } from "react";

interface UseAutoPageSizeOptions {
  /** Height of table header in pixels. Default: 41 */
  headerHeight?: number;
  /** Height of each row in pixels. Default: 49 */
  rowHeight?: number;
  /** Minimum page size. Default: 5 */
  minSize?: number;
  /** Maximum page size. Default: 50 */
  maxSize?: number;
  /** Callback when page size changes */
  onSizeChange?: (size: number) => void;
}

export function useAutoPageSize(options: UseAutoPageSizeOptions = {}) {
  const {
    headerHeight = 41,
    rowHeight = 49,
    minSize = 5,
    maxSize = 50,
    onSizeChange,
  } = options;

  const containerRef = useRef<HTMLDivElement>(null);
  const [calculatedSize, setCalculatedSize] = useState<number>(10);
  const lastSizeRef = useRef<number>(10);
  const onSizeChangeRef = useRef(onSizeChange);

  useEffect(() => {
    onSizeChangeRef.current = onSizeChange;
  }, [onSizeChange]);

  const calculatePageSize = useCallback(() => {
    if (!containerRef.current) return;

    const containerHeight = containerRef.current.clientHeight;
    const availableHeight = containerHeight - headerHeight;

    if (availableHeight < minSize * rowHeight) return;

    let size = Math.floor(availableHeight / rowHeight);

    // Clamp between min and max
    size = Math.max(minSize, Math.min(maxSize, size));

    if (size !== lastSizeRef.current) {
      lastSizeRef.current = size;
      setCalculatedSize(size);
      onSizeChangeRef.current?.(size);
    }
  }, [headerHeight, rowHeight, minSize, maxSize]);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const scheduleCalculation = () => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(calculatePageSize, 120);
    };

    scheduleCalculation();

    const resizeObserver = new ResizeObserver(scheduleCalculation);

    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      resizeObserver.disconnect();
    };
  }, [calculatePageSize]);

  return {
    containerRef,
    calculatedSize,
    recalculate: calculatePageSize,
  };
}
