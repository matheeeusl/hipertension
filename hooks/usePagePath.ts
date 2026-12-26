import { usePathname } from "next/navigation";

/** The address of the page without its last slash, which addresses have on the published site. */
export const usePagePath = (): string => usePathname().replace(/(.)\/$/, "$1");
