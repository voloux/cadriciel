import { createContext } from "react";

import { LiveAnnouncerController } from "@voloux/ui/core";

export const LiveAnnouncerContext = createContext<LiveAnnouncerController>(
  LiveAnnouncerController.getShared(),
);
