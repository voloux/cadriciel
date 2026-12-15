import { useEffect, useState } from "react";

function getVisualViewport(): VisualViewport | null {
  if (typeof window === "undefined") {
    return null;
  }
  const viewport: VisualViewport | null | undefined = window.visualViewport;
  return viewport ?? null;
}

function readKeyboardHeight(): number {
  const viewport = getVisualViewport();
  if (viewport === null) {
    return 0;
  }
  const diff = window.innerHeight - viewport.height - viewport.offsetTop;
  return diff > 40 ? Math.round(diff) : 0;
}

export function useKeyboardHeight(): number {
  const [height, setHeight] = useState<number>(readKeyboardHeight);

  useEffect(() => {
    const viewport = getVisualViewport();
    if (viewport === null) {
      return undefined;
    }

    const handleChange = (): void => {
      setHeight(readKeyboardHeight());
    };

    viewport.addEventListener("resize", handleChange);
    viewport.addEventListener("scroll", handleChange);
    return () => {
      viewport.removeEventListener("resize", handleChange);
      viewport.removeEventListener("scroll", handleChange);
    };
  }, []);

  return height;
}
