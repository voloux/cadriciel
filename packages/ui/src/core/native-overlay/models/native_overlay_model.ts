import { BaseModel } from "../../mvc/models/base_model.js";

import type { NativeOverlay } from "../types/native_overlay.js";
import type { NativeOverlayState } from "../types/native_overlay_state.js";

export class NativeOverlayModel extends BaseModel<NativeOverlayState> {
  constructor() {
    super({ hosts: [], overlays: [] });
  }

  addHost(id: string, isWindow: boolean): void {
    const state = this.getState();
    // The page is below its windows, also when one of them is open from the start and comes first.
    this.setState({ ...state, hosts: isWindow ? [...state.hosts, id] : [id, ...state.hosts] });
  }

  removeHost(id: string): void {
    const state = this.getState();
    this.setState({ ...state, hosts: state.hosts.filter((host) => host !== id) });
  }

  setOverlay(overlay: NativeOverlay): void {
    const state = this.getState();
    const isShown = state.overlays.some(({ id }) => id === overlay.id);
    this.setState({
      ...state,
      overlays: isShown
        ? state.overlays.map((current) => (current.id === overlay.id ? overlay : current))
        : [...state.overlays, overlay],
    });
  }

  removeOverlay(id: string): void {
    const state = this.getState();
    this.setState({ ...state, overlays: state.overlays.filter((overlay) => overlay.id !== id) });
  }
}
