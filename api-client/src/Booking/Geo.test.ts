import { describe, expect, it } from 'vitest';

import { distanceMeters, estimateArrival, fitMapView, formatDistance, tilesForView, worldPixel } from './Geo';

// Hitech City and Kondapur, Hyderabad: about 3 km apart.
const HITECH = { lat: 17.4474, lng: 78.3762 };
const KONDAPUR = { lat: 17.4698, lng: 78.3578 };

describe('distance and arrival', () => {
  it('measures straight-line distance', () => {
    expect(distanceMeters(HITECH, KONDAPUR)).toBeGreaterThan(3000);
    expect(distanceMeters(HITECH, KONDAPUR)).toBeLessThan(3400);
    expect(distanceMeters(HITECH, HITECH)).toBe(0);
  });

  it('estimates minutes at city two-wheeler speed', () => {
    const eta = estimateArrival(KONDAPUR, HITECH);
    expect(eta.roadMeters).toBeGreaterThan(4000);
    expect(eta.minutes).toBeGreaterThanOrEqual(12);
    expect(eta.minutes).toBeLessThanOrEqual(14);
  });

  it('says arriving now when very close, and at least 1 minute otherwise', () => {
    expect(estimateArrival(HITECH, { lat: 17.4478, lng: 78.3762 }).minutes).toBe(0);
    expect(estimateArrival(HITECH, { lat: 17.449, lng: 78.3762 }).minutes).toBe(1);
  });

  it('formats distances', () => {
    expect(formatDistance(842)).toBe('840 m');
    expect(formatDistance(2440)).toBe('2.4 km');
    expect(formatDistance(14_600)).toBe('15 km');
  });
});

describe('map view', () => {
  it('projects the equator and prime meridian to the middle of the world', () => {
    expect(worldPixel({ lat: 0, lng: 0 }, 0)).toEqual({ x: 128, y: 128 });
  });

  it('fits both points inside the box with padding', () => {
    const view = fitMapView([HITECH, KONDAPUR], 340, 200, 40);
    for (const p of [HITECH, KONDAPUR]) {
      const px = worldPixel(p, view.zoom);
      expect(px.x - view.originX).toBeGreaterThanOrEqual(40);
      expect(px.x - view.originX).toBeLessThanOrEqual(300);
      expect(px.y - view.originY).toBeGreaterThanOrEqual(40);
      expect(px.y - view.originY).toBeLessThanOrEqual(160);
    }
    // ...and is not zoomed out further than it needs to be.
    const a = worldPixel(HITECH, view.zoom + 1);
    const b = worldPixel(KONDAPUR, view.zoom + 1);
    expect(Math.abs(a.x - b.x) > 260 || Math.abs(a.y - b.y) > 120).toBe(true);
  });

  it('covers the whole box with tiles', () => {
    const view = fitMapView([HITECH], 340, 200);
    const tiles = tilesForView(view, 340, 200);
    expect(tiles.length).toBeGreaterThanOrEqual(2);
    expect(Math.min(...tiles.map((t) => t.left))).toBeLessThanOrEqual(0);
    expect(Math.max(...tiles.map((t) => t.left + 256))).toBeGreaterThanOrEqual(340);
    expect(tiles.every((t) => t.z === 16)).toBe(true);
  });
});
