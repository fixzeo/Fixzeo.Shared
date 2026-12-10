/** A point on the map, in degrees. */
export interface GeoPoint {
  lat: number;
  lng: number;
}

/** How PostGIS takes a point as text (longitude first). */
export function toGeography(p: GeoPoint): string {
  return `SRID=4326;POINT(${p.lng} ${p.lat})`;
}

const EARTH_RADIUS_M = 6_371_000;
/** City roads are rarely straight: a road trip is about this much longer than the straight line. */
const ROAD_FACTOR = 1.35;
/** A two-wheeler in Indian city traffic, door to door, in metres per minute (about 20 km/h). */
const CITY_SPEED_M_PER_MIN = 20_000 / 60;
/** Inside this distance the expert is treated as arriving now. */
const ARRIVING_M = 150;

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Straight-line distance between two points, in metres. */
export function distanceMeters(a: GeoPoint, b: GeoPoint): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export interface ArrivalEstimate {
  /** Estimated road distance, in metres. */
  roadMeters: number;
  /** Whole minutes, at least 1; 0 means arriving now. */
  minutes: number;
}

/**
 * Rough arrival time from the expert's position to the home: straight line x road factor at city
 * two-wheeler speed. It does not know about traffic, so screens show it as "about N min".
 */
export function estimateArrival(from: GeoPoint, to: GeoPoint): ArrivalEstimate {
  const straight = distanceMeters(from, to);
  const roadMeters = Math.round(straight * ROAD_FACTOR);
  if (straight <= ARRIVING_M) return { roadMeters, minutes: 0 };
  return { roadMeters, minutes: Math.max(1, Math.ceil(roadMeters / CITY_SPEED_M_PER_MIN)) };
}

/** "850 m" / "2.4 km" */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  return `${(meters / 1000).toFixed(meters < 10_000 ? 1 : 0)} km`;
}

// --- Web-map (slippy tile) maths ------------------------------------------------------------

export const TILE_SIZE = 256;
const MAX_ZOOM = 17;
const MIN_ZOOM = 3;

/** Position of a point in world pixels at a zoom level (Web Mercator, as every tile map uses). */
export function worldPixel(p: GeoPoint, zoom: number): { x: number; y: number } {
  const scale = TILE_SIZE * 2 ** zoom;
  const lat = Math.max(-85.05112878, Math.min(85.05112878, p.lat));
  const sin = Math.sin(rad(lat));
  return {
    x: ((p.lng + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  };
}

export interface MapView {
  zoom: number;
  /** World pixel at the top-left corner of the view. */
  originX: number;
  originY: number;
}

/**
 * The closest zoom that shows every point inside a width x height box with `padding` pixels to
 * spare on each side, centred on the points. One point alone is shown at street level.
 */
export function fitMapView(points: GeoPoint[], width: number, height: number, padding = 48): MapView {
  if (points.length === 0 || width <= 0 || height <= 0) return { zoom: MIN_ZOOM, originX: 0, originY: 0 };
  let zoom = points.length === 1 ? 16 : MAX_ZOOM;
  for (; zoom > MIN_ZOOM; zoom--) {
    const px = points.map((p) => worldPixel(p, zoom));
    const spanX = Math.max(...px.map((q) => q.x)) - Math.min(...px.map((q) => q.x));
    const spanY = Math.max(...px.map((q) => q.y)) - Math.min(...px.map((q) => q.y));
    if (spanX <= width - 2 * padding && spanY <= height - 2 * padding) break;
  }
  const px = points.map((p) => worldPixel(p, zoom));
  const cx = (Math.max(...px.map((q) => q.x)) + Math.min(...px.map((q) => q.x))) / 2;
  const cy = (Math.max(...px.map((q) => q.y)) + Math.min(...px.map((q) => q.y))) / 2;
  return { zoom, originX: cx - width / 2, originY: cy - height / 2 };
}

/** The tiles that cover a view, with where each one sits inside it. */
export function tilesForView(view: MapView, width: number, height: number): { x: number; y: number; z: number; left: number; top: number }[] {
  const count = 2 ** view.zoom;
  const tiles = [];
  const firstX = Math.floor(view.originX / TILE_SIZE);
  const firstY = Math.floor(view.originY / TILE_SIZE);
  const lastX = Math.floor((view.originX + width) / TILE_SIZE);
  const lastY = Math.floor((view.originY + height) / TILE_SIZE);
  for (let ty = firstY; ty <= lastY; ty++) {
    if (ty < 0 || ty >= count) continue;
    for (let tx = firstX; tx <= lastX; tx++) {
      tiles.push({
        x: ((tx % count) + count) % count,
        y: ty,
        z: view.zoom,
        left: tx * TILE_SIZE - view.originX,
        top: ty * TILE_SIZE - view.originY,
      });
    }
  }
  return tiles;
}
