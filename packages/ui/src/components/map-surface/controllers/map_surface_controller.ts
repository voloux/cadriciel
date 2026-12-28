import { BaseController, NodeBoundsReader } from "@voloux/ui/core";

import { mapSurfaceDefaults } from "../constants/map_surface_defaults.js";
import { MapSurfaceModel } from "../models/map_surface_model.js";

import type { BoundingRect } from "@voloux/ui/core";
import type { HapticEvent } from "@voloux/ui/motion";

import type { MapCoordinate } from "../types/map_coordinate.js";
import type { MapKeyEvent } from "../types/map_key_event.js";
import type { MapMarker } from "../types/map_marker.js";
import type { MapSurfaceOptions } from "../types/map_surface_options.js";
import type { MapSurfaceState } from "../types/map_surface_state.js";
import type { MapWheelEvent } from "../types/map_wheel_event.js";

export class MapSurfaceController extends BaseController<MapSurfaceState, MapSurfaceModel> {
  #wheelDelta = 0;
  #viewportNode: unknown = null;

  constructor(modelOrOptions?: MapSurfaceModel | MapSurfaceOptions) {
    super(
      modelOrOptions instanceof MapSurfaceModel
        ? modelOrOptions
        : new MapSurfaceModel(modelOrOptions),
    );
  }

  syncOptions(options: MapSurfaceOptions): void {
    this.model.syncOptions(options);
  }

  setViewportNode(node: unknown): void {
    this.#viewportNode = node;
  }

  handleViewportMeasure(rect: BoundingRect): void {
    if (rect.width > 0) {
      this.model.setMeasuredWidth(rect.width);
    }
  }

  commitCenter(next: MapCoordinate, onCenterChange?: (center: MapCoordinate) => void): void {
    const { viewCenter } = this.getState();
    const clamped = this.model.commitCenter(next);
    if (clamped.lat !== viewCenter.lat || clamped.lng !== viewCenter.lng) {
      onCenterChange?.(clamped);
    }
  }

  #reportZoom(
    previousZoom: number,
    nextZoom: number,
    onZoomChange: ((zoom: number) => void) | undefined,
  ): void {
    if (nextZoom !== previousZoom) {
      onZoomChange?.(nextZoom);
    }
  }

  updateZoom(
    nextZoom: number,
    onZoomChange?: (zoom: number) => void,
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    const { activeZoom } = this.getState();
    const { clamped, hitBoundary } = this.model.updateZoom(nextZoom);
    onHaptic?.(hitBoundary ? "boundary" : "selection");
    this.#reportZoom(activeZoom, clamped, onZoomChange);
  }

  handleSelectMarker(
    markerId: string | null,
    markers: readonly MapMarker[],
    callbacks: {
      readonly onSelectMarker?: ((id: string | null) => void) | undefined;
      readonly onCenterChange?: ((center: MapCoordinate) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    this.model.selectMarker(markerId);
    callbacks.onHaptic?.("selection");
    if (markerId !== null) {
      const found = markers.find((m) => m.id === markerId);
      if (found !== undefined) {
        this.commitCenter({ lat: found.lat, lng: found.lng }, callbacks.onCenterChange);
      }
    }
    callbacks.onSelectMarker?.(markerId);
  }

  handleRecenter(callbacks: {
    readonly onCenterChange?: ((center: MapCoordinate) => void) | undefined;
    readonly onZoomChange?: ((zoom: number) => void) | undefined;
    readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
  }): void {
    callbacks.onHaptic?.("snap");
    const { activeZoom, viewCenter } = this.getState();
    const { center, zoom } = this.model.recenter();
    if (center.lat !== viewCenter.lat || center.lng !== viewCenter.lng) {
      callbacks.onCenterChange?.(center);
    }
    this.#reportZoom(activeZoom, zoom, callbacks.onZoomChange);
  }

  handlePinchScaleChange(nextScale: number, onZoomChange?: (zoom: number) => void): void {
    const { activeZoom } = this.getState();
    this.#reportZoom(activeZoom, this.model.applyPinchScale(nextScale), onZoomChange);
  }

  snapPinchScale(scale: number): number {
    return this.model.snapPinchScale(scale);
  }

  /** Moves the map to a place that belongs to `scale`, which an app may not have applied yet. */
  handlePinchPanChange(
    nextPanX: number,
    nextPanY: number,
    onCenterChange?: (center: MapCoordinate) => void,
    scale?: number,
  ): void {
    const state = this.getState();
    const { lngSpan, latSpan } = MapSurfaceModel.resolveSpan(
      state.minZoom + Math.log2(scale ?? state.zoomScaleValue),
    );
    const nextLng = state.panOrigin.lng - (nextPanX / Math.max(1, state.width)) * lngSpan;
    const nextLat = state.panOrigin.lat + (nextPanY / Math.max(1, state.height)) * latSpan;
    this.commitCenter({ lat: nextLat, lng: nextLng }, onCenterChange);
  }

  /** Moves the map so that a place in the window shows the same spot at another zoom. */
  #centerAround(
    point: { readonly clientX: number; readonly clientY: number },
    nextZoom: number,
    onCenterChange?: (center: MapCoordinate) => void,
  ): void {
    const rect = NodeBoundsReader.read(this.#viewportNode);
    if (rect === null || rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const { activeZoom, viewCenter } = this.getState();
    const span = MapSurfaceModel.resolveSpan(activeZoom);
    const nextSpan = MapSurfaceModel.resolveSpan(nextZoom);
    const relX = (point.clientX - rect.left) / rect.width - 0.5;
    const relY = (point.clientY - rect.top) / rect.height - 0.5;
    this.commitCenter(
      {
        lat: viewCenter.lat - relY * (span.latSpan - nextSpan.latSpan),
        lng: viewCenter.lng + relX * (span.lngSpan - nextSpan.lngSpan),
      },
      onCenterChange,
    );
  }

  handleDoubleTapMap(
    clientX: number,
    clientY: number,
    callbacks: {
      readonly onCenterChange?: ((center: MapCoordinate) => void) | undefined;
      readonly onZoomChange?: ((zoom: number) => void) | undefined;
    },
  ): void {
    const state = this.getState();
    const nextZoom = Math.min(state.maxZoom, state.activeZoom + 1);
    this.#centerAround({ clientX, clientY }, nextZoom, callbacks.onCenterChange);
    const { clamped } = this.model.updateZoom(nextZoom);
    this.#reportZoom(state.activeZoom, clamped, callbacks.onZoomChange);
  }

  handleKeyDown(
    event: MapKeyEvent,
    callbacks: {
      readonly onCenterChange?: ((center: MapCoordinate) => void) | undefined;
      readonly onZoomChange?: ((zoom: number) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (event.ctrlKey === true || event.metaKey === true || event.altKey === true) {
      return;
    }
    const state = this.getState();
    const factor =
      event.shiftKey === true
        ? mapSurfaceDefaults.keyboardPanFraction * 2
        : mapSurfaceDefaults.keyboardPanFraction;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      callbacks.onHaptic?.("selection");
      this.commitCenter(
        { lat: state.viewCenter.lat, lng: state.viewCenter.lng - state.lngSpan * factor },
        callbacks.onCenterChange,
      );
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      callbacks.onHaptic?.("selection");
      this.commitCenter(
        { lat: state.viewCenter.lat, lng: state.viewCenter.lng + state.lngSpan * factor },
        callbacks.onCenterChange,
      );
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      callbacks.onHaptic?.("selection");
      this.commitCenter(
        { lat: state.viewCenter.lat + state.latSpan * factor, lng: state.viewCenter.lng },
        callbacks.onCenterChange,
      );
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      callbacks.onHaptic?.("selection");
      this.commitCenter(
        { lat: state.viewCenter.lat - state.latSpan * factor, lng: state.viewCenter.lng },
        callbacks.onCenterChange,
      );
      return;
    }
    if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      this.updateZoom(state.activeZoom + 1, callbacks.onZoomChange, callbacks.onHaptic);
      return;
    }
    if (event.key === "-" || event.key === "_") {
      event.preventDefault();
      this.updateZoom(state.activeZoom - 1, callbacks.onZoomChange, callbacks.onHaptic);
    }
  }

  handleWheel(
    event: MapWheelEvent,
    callbacks: {
      readonly onCenterChange?: ((center: MapCoordinate) => void) | undefined;
      readonly onZoomChange?: ((zoom: number) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const state = this.getState();
    if (!state.wheelZoomEnabled) {
      return;
    }
    event.preventDefault();
    const deltaPx =
      event.deltaMode === 1 ? event.deltaY * mapSurfaceDefaults.wheelLineHeightPx : event.deltaY;
    if (deltaPx === 0 || !Number.isFinite(deltaPx)) {
      return;
    }
    if (Math.sign(deltaPx) !== Math.sign(this.#wheelDelta)) {
      this.#wheelDelta = 0;
    }
    this.#wheelDelta += deltaPx;
    if (Math.abs(this.#wheelDelta) < mapSurfaceDefaults.wheelZoomStepPx) {
      return;
    }
    const direction = this.#wheelDelta < 0 ? 1 : -1;
    this.#wheelDelta = 0;
    const nextZoom = state.activeZoom + direction;
    if (event.clientX !== undefined && event.clientY !== undefined) {
      this.#centerAround(
        { clientX: event.clientX, clientY: event.clientY },
        Math.max(state.minZoom, Math.min(state.maxZoom, nextZoom)),
        callbacks.onCenterChange,
      );
    }
    this.updateZoom(nextZoom, callbacks.onZoomChange, callbacks.onHaptic);
  }

  handleViewportFocus(event: unknown, showRing: boolean): void {
    if (
      event === undefined ||
      event === null ||
      (typeof event === "object" &&
        "target" in event &&
        "currentTarget" in event &&
        event.target === event.currentTarget)
    ) {
      this.model.setViewportFocused(showRing);
    }
  }

  setViewportFocused(focused: boolean): void {
    this.model.setViewportFocused(focused);
  }

  setHoveredMarkerId(markerId: string | null): void {
    this.model.setHoveredMarkerId(markerId);
  }

  clearHoveredMarkerIdIf(markerId: string): void {
    this.model.clearHoveredMarkerIdIf(markerId);
  }
}
