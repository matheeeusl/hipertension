import type { ReactElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

/** Pixels per chart pixel. Makes almost 300 per inch in print. */
const SCALE = 3;

export interface ChartImage {
  /** A data URL. */
  png: string;
  width: number;
  height: number;
}

/**
 * Draws a chart out of sight and gives its picture. The chart must render one
 * SVG that sets its own colours, since page styles don't reach the picture.
 * Removes everything it added to the page, also if drawing or capturing fails.
 */
export const captureChart = async (chart: ReactElement): Promise<ChartImage> => {
  const container = document.createElement("div");
  container.style.cssText = "position:absolute;left:-9999px;top:0";
  container.setAttribute("aria-hidden", "true");

  const errors: unknown[] = [];
  // React reports errors while drawing here instead of throwing them.
  const root = createRoot(container, { onUncaughtError: (error) => errors.push(error) });
  try {
    document.body.appendChild(container);
    flushSync(() => root.render(chart));
    if (errors.length > 0) throw errors[0];
    const svg = container.querySelector("svg");
    if (!svg) throw new Error("The chart has no SVG");
    return await toImage(svg);
  } finally {
    root.unmount();
    container.remove();
  }
};

const toImage = async (svg: SVGSVGElement): Promise<ChartImage> => {
  const width = Number(svg.getAttribute("width"));
  const height = Number(svg.getAttribute("height"));

  const canvas = document.createElement("canvas");
  canvas.width = width * SCALE;
  canvas.height = height * SCALE;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't draw the chart");

  const image = new Image();
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = () => reject(new Error("The chart couldn't be read as a picture"));
    const source = new XMLSerializer().serializeToString(svg);
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
  });
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { png: canvas.toDataURL("image/png"), width, height };
};
