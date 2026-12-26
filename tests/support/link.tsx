import type { ComponentProps } from "react";
import { goTo } from "./router";

/** Stand-in for `next/link`, which needs Next's own router to be running. */
const Link = ({ href, onClick, ...props }: ComponentProps<"a"> & { href: string }) => (
  <a
    {...props}
    href={href}
    onClick={(event) => {
      onClick?.(event);
      event.preventDefault();
      goTo(href);
    }}
  />
);

export default Link;
