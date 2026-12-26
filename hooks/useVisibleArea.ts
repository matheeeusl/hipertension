import { useEffect, useState } from "react";

interface VisibleArea {
  /** How much of the bottom of the page the keyboard covers, in pixels. */
  covered: number;
  height: number;
}

const read = (): VisibleArea | undefined => {
  const area = window.visualViewport;
  // Zooming in also makes the visible part smaller, but covers nothing.
  if (!area || area.scale > 1.01) return undefined;
  const covered = Math.round(window.innerHeight - area.height - area.offsetTop);
  return covered > 0 ? { covered, height: Math.round(area.height) } : undefined;
};

/**
 * The part of the page that a phone's keyboard leaves visible, or undefined when
 * nothing is covered. Phones put the keyboard over the page without resizing it,
 * so what is fixed at the bottom would end up behind it.
 */
export const useVisibleArea = (): VisibleArea | undefined => {
  const [area, setArea] = useState<VisibleArea>();

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () =>
      setArea((current) => {
        const next = read();
        return next?.covered === current?.covered && next?.height === current?.height
          ? current
          : next;
      });
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, []);

  return area;
};
