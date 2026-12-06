import { createContext, use, useCallback, useEffect, useEffectEvent, useState, type ReactNode } from 'react';

import type { BookingClient, ProClient } from './BookingTypes';

const BookingContext = createContext<BookingClient | null>(null);
const ProContext = createContext<ProClient | null>(null);

export function BookingProvider({
  client,
  proClient,
  children,
}: {
  client: BookingClient;
  proClient: ProClient;
  children: ReactNode;
}) {
  return (
    <BookingContext value={client}>
      <ProContext value={proClient}>{children}</ProContext>
    </BookingContext>
  );
}

export function useProClient(): ProClient {
  const client = use(ProContext);
  if (!client) throw new Error('useProClient must be used inside <BookingProvider>');
  return client;
}

/**
 * Call `tick` now and then every `ms` while `active` (e.g. while a screen is open and a job is
 * live). Each call waits for the previous one, so slow networks never pile up requests.
 */
export function usePolling(tick: () => Promise<unknown>, ms: number, active: boolean) {
  const run = useEffectEvent(tick);
  useEffect(() => {
    if (!active) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const loop = async () => {
      try {
        await run();
      } catch {
        // Keep polling; the screen shows the last good state.
      }
      if (!stopped) timer = setTimeout(loop, ms);
    };
    void loop();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [ms, active]);
}

export function useBookingClient(): BookingClient {
  const client = use(BookingContext);
  if (!client) throw new Error('useBookingClient must be used inside <BookingProvider>');
  return client;
}

export interface Loadable<T> {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  reload: () => void;
}

/**
 * Load data once (and again when `deps` change or `reload` is called).
 * Keeps the last data while reloading, so lists do not flash empty.
 */
export function useBookingQuery<T>(load: (client: BookingClient) => Promise<T>, deps: readonly unknown[]): Loadable<T> {
  const client = useBookingClient();
  const [data, setData] = useState<T>();
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const runLoad = useEffectEvent(() => load(client));

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    runLoad()
      .then((d) => {
        if (active) setData(d);
      })
      .catch((e: unknown) => {
        if (active) setError(e);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, version, ...deps]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, loading, reload };
}
