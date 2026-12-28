import { useEffect, useState } from "react";

import { OpeningPressController } from "../../shared/controllers/opening_press_controller.js";

import type { OpeningPress } from "../../shared/types/opening_press.js";

/** Tells the click that ends the press which opened a menu from a click that should close it. */
export function useOpeningPress(): OpeningPress {
  // oxlint-disable-next-line react/hook-use-state -- Controller instance is initialized once per mount and never replaced.
  const [controller] = useState(() => new OpeningPressController());

  useEffect(
    () => (): void => {
      controller.end();
    },
    [controller],
  );

  return controller;
}
