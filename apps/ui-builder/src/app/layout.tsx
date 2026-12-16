import "./globals.css";

import type { Metadata } from "next";
import type { ReactElement, ReactNode } from "react";

export const metadata: Metadata = {
  title: "Voloux UI Builder",
  description:
    "Interactive configuration workbench and full 126-component live website preview for @voloux/ui.",
};

export default function RootLayout({ children }: { readonly children: ReactNode }): ReactElement {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
