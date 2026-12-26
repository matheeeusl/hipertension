import { useState } from "react";

export const usePagination = <T>(items: T[], pageSize: number) => {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));

  // Deleting can remove the page being shown, so step back to the last one left.
  if (page > totalPages) setPage(totalPages);

  return {
    page,
    totalPages,
    pageItems: items.slice((page - 1) * pageSize, page * pageSize),
    setPage,
  };
};
