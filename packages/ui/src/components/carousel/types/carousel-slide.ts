import type { ReactNode } from "react";

export interface CarouselSlide {
  readonly id: string;
  readonly content: ReactNode;
  readonly label?: string | undefined;
}
