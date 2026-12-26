import { useCallback, useEffect, useRef, useState } from "react";

/** The width of an element, 0 until it is on the page. */
export const useWidth = () => {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const measure = useCallback(() => setWidth(box.current?.getBoundingClientRect().width ?? 0), []);
  useEffect(() => {
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, [measure]);
  return [box, width] as const;
};
