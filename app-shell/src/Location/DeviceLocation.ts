import type { DeviceLocation } from '@fixzeo/api-client';
import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

export type LocationResult = { ok: true; where: DeviceLocation } | { ok: false; reason: 'denied' | 'unavailable' };

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      },
    );
  });
}

/** Ask for location permission when needed, then read the phone's position once. Never throws. */
export async function readDeviceLocation(timeoutMs = 8000): Promise<LocationResult> {
  try {
    let permission = await Location.getForegroundPermissionsAsync();
    if (permission.status !== 'granted' && permission.canAskAgain) {
      permission = await Location.requestForegroundPermissionsAsync();
    }
    if (permission.status !== 'granted') return { ok: false, reason: 'denied' };
    const position =
      (await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), timeoutMs)) ??
      (await withTimeout(Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 }), 2000));
    if (!position) return { ok: false, reason: 'unavailable' };
    return {
      ok: true,
      where: { lat: position.coords.latitude, lng: position.coords.longitude, accuracyM: position.coords.accuracy ?? null },
    };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}

/** What an address form can be pre-filled with from a map position. */
export interface PlaceGuess {
  /** Street / locality / city, ready for the "area" field. */
  area: string;
  pincode: string | null;
  /** Short place name for a header, e.g. "Madhapur". */
  title: string;
  /** City and state under it, e.g. "Hyderabad, Telangana". */
  subtitle: string;
}

const PINCODE = /^[1-9][0-9]{5}$/;

function joinParts(parts: (string | null | undefined)[]): string {
  const seen = new Set<string>();
  return parts
    .map((p) => p?.trim())
    .filter((p): p is string => !!p && !seen.has(p.toLowerCase()) && !!seen.add(p.toLowerCase()))
    .join(', ')
    .slice(0, 150);
}

/**
 * Turn a position into a rough address. Phones use their own geocoder (free, on device); the web
 * build asks OpenStreetMap's Nominatim, which allows light use like this one lookup per address.
 */
export async function describePlace(where: { lat: number; lng: number }): Promise<PlaceGuess | null> {
  try {
    if (Platform.OS !== 'web') {
      const [first] = await Location.reverseGeocodeAsync({ latitude: where.lat, longitude: where.lng });
      if (!first) return null;
      const area = joinParts([first.street, first.district, first.subregion, first.city]);
      if (!area) return null;
      return {
        area,
        pincode: first.postalCode && PINCODE.test(first.postalCode) ? first.postalCode : null,
        title: first.district ?? first.subregion ?? first.city ?? area,
        subtitle: joinParts([first.city, first.region]),
      };
    }
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&addressdetails=1&accept-language=en&lat=${where.lat}&lon=${where.lng}`;
    const response = await withTimeout(fetch(url, { headers: { Accept: 'application/json' } }), 6000);
    if (!response?.ok) return null;
    const body = (await response.json()) as { address?: Record<string, string | undefined> };
    const a = body.address ?? {};
    const city = a.city ?? a.town ?? a.village ?? a.county;
    const area = joinParts([a.road, a.neighbourhood ?? a.quarter, a.suburb, city]);
    if (!area) return null;
    const pincode = a.postcode?.replace(/\s/g, '') ?? null;
    return {
      area,
      pincode: pincode && PINCODE.test(pincode) ? pincode : null,
      title: a.suburb ?? a.neighbourhood ?? a.quarter ?? city ?? area,
      subtitle: joinParts([city, a.state]),
    };
  } catch {
    return null;
  }
}

/** `failing`: location is on but the last few sends did not reach the server (usually no internet). */
export type SharingState = 'idle' | 'sharing' | 'denied' | 'failing';

const FAILING_AFTER = 3;

interface Position {
  coords: { latitude: number; longitude: number; accuracy: number | null };
}

interface BrowserGeolocation {
  watchPosition(ok: (p: Position) => void, fail?: () => void, options?: { enableHighAccuracy?: boolean; maximumAge?: number }): number;
  clearWatch(id: number): void;
}

/**
 * Keep reporting the position. On the web this talks to the browser directly: expo-location's web
 * watcher reports updates under the browser's watch id instead of its own, so they can be lost, and
 * removing it never stops the browser's watch.
 */
async function watchPosition(everyMs: number, minMoveM: number, onPosition: (p: Position) => void): Promise<{ remove(): void }> {
  if (Platform.OS === 'web') {
    const geo = (globalThis as { navigator?: { geolocation?: BrowserGeolocation } }).navigator?.geolocation;
    if (!geo) throw new Error('no geolocation');
    const id = geo.watchPosition(onPosition, undefined, { enableHighAccuracy: true, maximumAge: everyMs });
    return { remove: () => geo.clearWatch(id) };
  }
  return Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: everyMs, distanceInterval: minMoveM }, onPosition);
}

/**
 * While `active`, watch the phone's position and hand it to `send` at most every `everyMs`
 * (and only after moving `minMoveM`). Used by the pro app on the way to a job.
 */
export function useShareLocation(active: boolean, send: (where: DeviceLocation) => Promise<void>, everyMs = 10_000, minMoveM = 15): SharingState {
  const [state, setState] = useState<SharingState>('idle');
  const sendRef = useRef(send);
  useEffect(() => {
    sendRef.current = send;
  }, [send]);

  useEffect(() => {
    if (!active) return;
    let stopped = false;
    let subscription: { remove(): void } | null = null;
    let lastSent = 0;
    let failures = 0;
    let latest: Position | null = null;
    // Standing still produces no position updates; re-send the last one so the customer's map stays live.
    const heartbeat = setInterval(() => {
      if (latest && Date.now() - lastSent >= everyMs * 3) push(latest);
    }, everyMs);
    const push = (p: Position) => {
      latest = p;
      const now = Date.now();
      if (now - lastSent < everyMs) return;
      lastSent = now;
      sendRef.current({ lat: p.coords.latitude, lng: p.coords.longitude, accuracyM: p.coords.accuracy ?? null }).then(
        () => {
          if (failures >= FAILING_AFTER && !stopped) setState('sharing');
          failures = 0;
        },
        () => {
          // Retried by the next position update (or the heartbeat); tell the pro if it keeps failing.
          lastSent = 0;
          failures += 1;
          if (failures === FAILING_AFTER && !stopped) setState('failing');
        },
      );
    };

    void (async () => {
      let permission = await Location.getForegroundPermissionsAsync().catch(() => null);
      if (permission && permission.status !== 'granted' && permission.canAskAgain) {
        permission = await Location.requestForegroundPermissionsAsync().catch(() => null);
      }
      if (stopped) return;
      if (permission?.status !== 'granted') {
        setState('denied');
        return;
      }
      setState('sharing');
      try {
        subscription = await watchPosition(everyMs, minMoveM, push);
        if (stopped) subscription.remove();
      } catch {
        if (!stopped) setState('denied');
      }
    })();

    return () => {
      stopped = true;
      clearInterval(heartbeat);
      subscription?.remove();
    };
  }, [active, everyMs, minMoveM]);

  return active ? state : 'idle';
}
