import { BaseModel } from "@voloux/ui/core";

import { mapSurfaceDefaults } from "../constants/map_surface_defaults.js";

import type { MapCoordinate } from "../types/map_coordinate.js";
import type { MapSurfaceOptions } from "../types/map_surface_options.js";
import type { MapSurfaceState } from "../types/map_surface_state.js";

export class MapSurfaceModel extends BaseModel<MapSurfaceState> {
  #isControlledZoom: boolean;
  #controlledZoom: number | undefined;
  #uncontrolledZoom: number;
  #syncedZoomProp: number | undefined;
  #homeZoom: number;
  #controlledSelectedId: string | null | undefined;
  #uncontrolledSelectedId: string | null;
  #syncedCenterProp: MapCoordinate;
  #explicitWidth: number | undefined;
  #measuredWidth: number | null = null;

  constructor(options?: MapSurfaceOptions) {
    const resolved: MapSurfaceOptions = options ?? {
      center: { lat: 0, lng: 0 },
      hasOnZoomChange: false,
      minZoom: mapSurfaceDefaults.minZoom,
      maxZoom: mapSurfaceDefaults.maxZoom,
      height: 280,
      reducedMotion: false,
      wheelZoomEnabled: true,
    };
    const initialZoom =
      resolved.zoom ??
      Math.max(resolved.minZoom, Math.min(resolved.maxZoom, mapSurfaceDefaults.zoom));
    const isControlledZoom = resolved.zoom !== undefined && resolved.hasOnZoomChange;
    const width = resolved.explicitWidth ?? mapSurfaceDefaults.fallbackWidth;

    super(
      MapSurfaceModel.#composeState({
        activeZoom: initialZoom,
        homeZoom: initialZoom,
        minZoom: resolved.minZoom,
        maxZoom: resolved.maxZoom,
        viewCenter: resolved.center,
        panOrigin: resolved.center,
        activeSelectedId: resolved.selectedMarkerId ?? null,
        hoveredMarkerId: null,
        width,
        height: resolved.height,
        viewportFocused: false,
        reducedMotion: resolved.reducedMotion,
        wheelZoomEnabled: resolved.wheelZoomEnabled,
      }),
    );

    this.#isControlledZoom = isControlledZoom;
    this.#controlledZoom = resolved.zoom;
    this.#uncontrolledZoom = initialZoom;
    this.#syncedZoomProp = resolved.zoom;
    this.#homeZoom = initialZoom;
    this.#controlledSelectedId = resolved.selectedMarkerId;
    this.#uncontrolledSelectedId = resolved.selectedMarkerId ?? null;
    this.#syncedCenterProp = resolved.center;
    this.#explicitWidth = resolved.explicitWidth;
  }

  static #isSameCoordinate(a: MapCoordinate, b: MapCoordinate): boolean {
    return Object.is(a.lat, b.lat) && Object.is(a.lng, b.lng);
  }

  /** The part of the world that is in view at a zoom, in degrees. */
  static resolveSpan(zoom: number): { readonly lngSpan: number; readonly latSpan: number } {
    return { lngSpan: 360 / 2 ** zoom, latSpan: 180 / 2 ** zoom };
  }

  static #composeState(
    base: Omit<
      MapSurfaceState,
      | "lngSpan"
      | "latSpan"
      | "currentPanX"
      | "currentPanY"
      | "zoomScaleValue"
      | "maxScaleValue"
      | "backdropTransform"
    >,
  ): MapSurfaceState {
    const { lngSpan, latSpan } = MapSurfaceModel.resolveSpan(base.activeZoom);
    const currentPanX = ((base.panOrigin.lng - base.viewCenter.lng) / lngSpan) * base.width;
    const currentPanY = ((base.viewCenter.lat - base.panOrigin.lat) / latSpan) * base.height;
    const zoomScaleValue = 2 ** (base.activeZoom - base.minZoom);
    const maxScaleValue = 2 ** (base.maxZoom - base.minZoom);
    const panX = Math.round(currentPanX);
    const panY = Math.round(currentPanY);
    const zoomScale = Math.max(0.6, Math.min(2.5, 2 ** ((base.activeZoom - base.homeZoom) * 0.25)));
    const backdropTransform = `translate(${String(panX)}px, ${String(panY)}px) scale(${zoomScale.toFixed(3)})`;

    return {
      ...base,
      lngSpan,
      latSpan,
      currentPanX,
      currentPanY,
      zoomScaleValue,
      maxScaleValue,
      backdropTransform,
    };
  }

  syncOptions(options: MapSurfaceOptions): void {
    const prev = this.getState();
    this.#isControlledZoom = options.zoom !== undefined && options.hasOnZoomChange;
    this.#controlledZoom = options.zoom;
    this.#controlledSelectedId = options.selectedMarkerId;
    this.#explicitWidth = options.explicitWidth;

    if (prev.minZoom !== options.minZoom || prev.maxZoom !== options.maxZoom) {
      const limit = (zoom: number): number =>
        Math.max(options.minZoom, Math.min(options.maxZoom, zoom));
      this.#uncontrolledZoom = limit(this.#uncontrolledZoom);
      this.#homeZoom = limit(this.#homeZoom);
    }

    if (!Object.is(this.#syncedZoomProp, options.zoom)) {
      this.#syncedZoomProp = options.zoom;
      if (options.zoom !== undefined) {
        this.#uncontrolledZoom = options.zoom;
        if (!this.#isControlledZoom) {
          this.#homeZoom = options.zoom;
        }
      }
    }

    let nextViewCenter = prev.viewCenter;
    let nextPanOrigin = prev.panOrigin;
    if (!MapSurfaceModel.#isSameCoordinate(this.#syncedCenterProp, options.center)) {
      this.#syncedCenterProp = options.center;
      if (!MapSurfaceModel.#isSameCoordinate(prev.viewCenter, options.center)) {
        nextViewCenter = options.center;
        nextPanOrigin = options.center;
      }
    }

    const activeZoom = this.#isControlledZoom
      ? (this.#controlledZoom ?? this.#uncontrolledZoom)
      : this.#uncontrolledZoom;
    const activeSelectedId =
      this.#controlledSelectedId === undefined
        ? this.#uncontrolledSelectedId
        : this.#controlledSelectedId;
    const width = this.#explicitWidth ?? this.#measuredWidth ?? mapSurfaceDefaults.fallbackWidth;

    if (
      prev.activeZoom === activeZoom &&
      prev.homeZoom === this.#homeZoom &&
      prev.minZoom === options.minZoom &&
      prev.maxZoom === options.maxZoom &&
      MapSurfaceModel.#isSameCoordinate(prev.viewCenter, nextViewCenter) &&
      MapSurfaceModel.#isSameCoordinate(prev.panOrigin, nextPanOrigin) &&
      prev.activeSelectedId === activeSelectedId &&
      prev.width === width &&
      prev.height === options.height &&
      prev.reducedMotion === options.reducedMotion &&
      prev.wheelZoomEnabled === options.wheelZoomEnabled
    ) {
      return;
    }

    const next = MapSurfaceModel.#composeState({
      activeZoom,
      homeZoom: this.#homeZoom,
      minZoom: options.minZoom,
      maxZoom: options.maxZoom,
      viewCenter: nextViewCenter,
      panOrigin: nextPanOrigin,
      activeSelectedId,
      hoveredMarkerId: prev.hoveredMarkerId,
      width,
      height: options.height,
      viewportFocused: prev.viewportFocused,
      reducedMotion: options.reducedMotion,
      wheelZoomEnabled: options.wheelZoomEnabled,
    });
    this.syncStateSilent(() => next);
  }

  commitCenter(next: MapCoordinate): MapCoordinate {
    const clamped: MapCoordinate = { lat: Math.max(-85, Math.min(85, next.lat)), lng: next.lng };
    this.#commit({ viewCenter: clamped });
    return clamped;
  }

  updateZoom(nextZoom: number): { readonly clamped: number; readonly hitBoundary: boolean } {
    const state = this.getState();
    const rounded = Math.round(nextZoom * 100) / 100;
    const clamped = Math.max(state.minZoom, Math.min(state.maxZoom, rounded));
    if (!this.#isControlledZoom) {
      this.#uncontrolledZoom = clamped;
      this.#commit({ activeZoom: clamped });
    }
    return { clamped, hitBoundary: rounded <= state.minZoom || rounded >= state.maxZoom };
  }

  /** The whole level nearest to a scale. The present level stays until another one is nearer. */
  #resolvePinchZoom(scale: number): number {
    const { activeZoom, minZoom, maxZoom } = this.getState();
    const zoom = minZoom + Math.log2(Math.max(1, scale));
    const level = Math.abs(zoom - activeZoom) < 0.5 ? activeZoom : Math.round(zoom);
    return Math.max(minZoom, Math.min(maxZoom, level));
  }

  /** The scale of the level that a pinch to `scale` shows. */
  snapPinchScale(scale: number): number {
    return 2 ** (this.#resolvePinchZoom(scale) - this.getState().minZoom);
  }

  applyPinchScale(nextScale: number): number {
    const clamped = this.#resolvePinchZoom(nextScale);
    if (!this.#isControlledZoom) {
      this.#uncontrolledZoom = clamped;
      this.#commit({ activeZoom: clamped });
    }
    return clamped;
  }

  selectMarker(markerId: string | null): void {
    if (this.#controlledSelectedId === undefined) {
      this.#uncontrolledSelectedId = markerId;
      this.#commit({ activeSelectedId: markerId });
    }
  }

  recenter(): { readonly center: MapCoordinate; readonly zoom: number } {
    const state = this.getState();
    const center = this.commitCenter(state.panOrigin);
    if (!this.#isControlledZoom) {
      this.#uncontrolledZoom = this.#homeZoom;
      this.#commit({ activeZoom: this.#homeZoom });
    }
    return { center, zoom: this.#homeZoom };
  }

  setHoveredMarkerId(hoveredMarkerId: string | null): void {
    if (this.getState().hoveredMarkerId === hoveredMarkerId) {
      return;
    }
    this.#commit({ hoveredMarkerId });
  }

  clearHoveredMarkerIdIf(markerId: string): void {
    if (this.getState().hoveredMarkerId !== markerId) {
      return;
    }
    this.#commit({ hoveredMarkerId: null });
  }

  setMeasuredWidth(width: number): void {
    const rounded = Math.round(width);
    if (rounded <= 0 || this.#measuredWidth === rounded) {
      return;
    }
    this.#measuredWidth = rounded;
    const effective = this.#explicitWidth ?? rounded;
    if (this.getState().width !== effective) {
      this.#commit({ width: effective });
    }
  }

  setViewportFocused(viewportFocused: boolean): void {
    if (this.getState().viewportFocused === viewportFocused) {
      return;
    }
    this.#commit({ viewportFocused });
  }

  #commit(patch: Partial<MapSurfaceState>): void {
    this.updateState((prev) =>
      MapSurfaceModel.#composeState({
        activeZoom: patch.activeZoom ?? prev.activeZoom,
        homeZoom: patch.homeZoom ?? prev.homeZoom,
        minZoom: patch.minZoom ?? prev.minZoom,
        maxZoom: patch.maxZoom ?? prev.maxZoom,
        viewCenter: patch.viewCenter ?? prev.viewCenter,
        panOrigin: patch.panOrigin ?? prev.panOrigin,
        activeSelectedId:
          patch.activeSelectedId !== undefined ? patch.activeSelectedId : prev.activeSelectedId,
        hoveredMarkerId:
          patch.hoveredMarkerId !== undefined ? patch.hoveredMarkerId : prev.hoveredMarkerId,
        width: patch.width ?? prev.width,
        height: patch.height ?? prev.height,
        viewportFocused: patch.viewportFocused ?? prev.viewportFocused,
        reducedMotion: patch.reducedMotion ?? prev.reducedMotion,
        wheelZoomEnabled: patch.wheelZoomEnabled ?? prev.wheelZoomEnabled,
      }),
    );
  }
}
