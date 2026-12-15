export function createPaginationWindow(options: {
  readonly currentPage: number;
  readonly totalPages: number;
  readonly siblingCount?: number | undefined;
  readonly boundaryCount?: number | undefined;
}): ReadonlyArray<number | "ellipsis"> {
  const totalPages = Math.max(0, Math.floor(options.totalPages));
  if (totalPages === 0) {
    return [];
  }
  const currentPage = Math.max(1, Math.min(totalPages, Math.floor(options.currentPage)));
  const siblingCount = Math.max(0, Math.floor(options.siblingCount ?? 1));
  const boundaryCount = Math.max(1, Math.floor(options.boundaryCount ?? 1));

  const maxVisibleWithoutEllipsis = boundaryCount * 2 + siblingCount * 2 + 3;
  if (totalPages <= maxVisibleWithoutEllipsis) {
    return Array.from({ length: totalPages }, (_unused, index) => index + 1);
  }

  const result: Array<number | "ellipsis"> = [];

  const leftSiblingStart = Math.max(
    Math.min(currentPage - siblingCount, totalPages - boundaryCount - siblingCount * 2 - 1),
    boundaryCount + 2,
  );
  const rightSiblingEnd = Math.min(
    Math.max(currentPage + siblingCount, boundaryCount + siblingCount * 2 + 2),
    totalPages - boundaryCount - 1,
  );

  for (let page = 1; page <= boundaryCount; page += 1) {
    result.push(page);
  }

  if (leftSiblingStart > boundaryCount + 2) {
    result.push("ellipsis");
  } else if (boundaryCount + 1 < totalPages - boundaryCount) {
    result.push(boundaryCount + 1);
  }

  for (let page = leftSiblingStart; page <= rightSiblingEnd; page += 1) {
    result.push(page);
  }

  if (rightSiblingEnd < totalPages - boundaryCount - 1) {
    result.push("ellipsis");
  } else if (totalPages - boundaryCount > boundaryCount) {
    result.push(totalPages - boundaryCount);
  }

  for (let page = totalPages - boundaryCount + 1; page <= totalPages; page += 1) {
    if (!result.includes(page)) {
      result.push(page);
    }
  }

  return result;
}
