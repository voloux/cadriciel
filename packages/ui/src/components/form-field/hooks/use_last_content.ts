import { useState } from "react";

/** Returns the content, or the last one there was, so that it stays while its box folds away. */
export function useLastContent<TContent>(content: TContent | undefined): TContent | undefined {
  const [last, setLast] = useState(content);
  if (content !== undefined && !Object.is(content, last)) {
    setLast(content);
  }
  return content ?? last;
}
