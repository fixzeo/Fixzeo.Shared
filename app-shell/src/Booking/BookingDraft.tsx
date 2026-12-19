import { useBookingQuery, type ApplianceInput, type CatalogService, type HomeSummary } from '@fixzeo/api-client';
import { MIN_BOOKING_PAISE, type Trade } from '@fixzeo/shared';
import { createContext, use, useCallback, useMemo, useState, type ReactNode } from 'react';

/**
 * Trades the customer app can show, in catalogue order. Each is shown only while it has at least
 * one visible service (staff switch services and categories on and off in the admin app).
 */
export const BOOKABLE_TRADES = ['electrical', 'plumbing', 'carpentry', 'furniture_assembly', 'waterproofing', 'appliances'] as const satisfies readonly Trade[];
export type BookableTrade = (typeof BOOKABLE_TRADES)[number];

export function isBookableTrade(value: unknown): value is BookableTrade {
  return typeof value === 'string' && (BOOKABLE_TRADES as readonly string[]).includes(value);
}

export type DraftMode = 'quick' | 'problem';

interface Draft {
  mode: DraftMode;
  trade: BookableTrade | null;
  /** serviceId -> quantity (quick fix only). */
  quantities: Record<string, number>;
  description: string;
  /** 'now' = live matching (Quick Fix only); 'slot' = slotStart is set. */
  when: 'now' | 'slot' | null;
  slotStart: string | null;
  homeId: string | null;
  /** The appliances to repair (appliance bookings only). */
  appliances: ApplianceInput[];
}

const EMPTY: Draft = {
  mode: 'quick',
  trade: null,
  quantities: {},
  description: '',
  when: null,
  slotStart: null,
  homeId: null,
  appliances: [],
};

interface BookingDraftValue {
  draft: Draft;
  homes: HomeSummary[];
  home: HomeSummary | null;
  catalog: CatalogService[];
  /** Ids of the services booked most lately, most booked first (empty if unknown). */
  mostBookedIds: string[];
  /** Bookable trades that have visible services (all of them if the catalogue could not load). */
  trades: BookableTrade[];
  /** Homes and prices are loading for the first time. */
  loading: boolean;
  error: unknown;
  reload: () => void;
  /** Start a quick-fix booking for a trade (no change if one for that trade is already in progress). */
  startQuickFix: (trade: BookableTrade) => void;
  startProblem: (trade: BookableTrade | null) => void;
  /** Start (or carry on) an appliance booking: a scheduled inspection visit for one to five appliances. */
  startAppliances: () => void;
  setAppliances: (appliances: ApplianceInput[]) => void;
  setTrade: (trade: BookableTrade) => void;
  setQuantity: (serviceId: string, quantity: number) => void;
  setDescription: (text: string) => void;
  setSlot: (start: string) => void;
  setNow: () => void;
  /** Start a Quick Fix with one service already added (from Home or Services). */
  startWithService: (trade: BookableTrade, serviceId: string) => void;
  setHome: (homeId: string) => void;
  reset: () => void;
  /** Selected quick-fix lines with their catalogue entries. */
  lines: { service: CatalogService; quantity: number }[];
  /** The diagnosis visit for the chosen trade in problem mode, if the catalogue has one. */
  diagnosisService: CatalogService | null;
  /** Labour total in paise (quick fix: sum of lines; problem: diagnosis fee or null). */
  total: number | null;
  meetsMinimum: boolean;
}

const Ctx = createContext<BookingDraftValue | null>(null);
const NO_IDS: string[] = [];

/**
 * Booking in progress, shared by the booking screens, plus the customer's homes and the prices
 * for their city tier. Lives in memory only: a booking is either confirmed or started again.
 */
export function BookingDraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<Draft>(EMPTY);

  const data = useBookingQuery(async (client) => {
    const homes = await client.getHomes();
    const tier = homes[0]?.cityTier ?? 2;
    // The ranking is a nice-to-have: if it fails, Home falls back to its hand-picked list.
    const [catalog, mostBookedIds] = await Promise.all([client.getCatalog(tier), client.mostBookedServices().catch(() => [])]);
    return { homes, catalog, mostBookedIds };
  }, []);

  const homes = data.data?.homes ?? [];
  const catalog = data.data?.catalog ?? [];
  const mostBookedIds = data.data?.mostBookedIds ?? NO_IDS;
  const home = homes.find((h) => h.id === draft.homeId) ?? homes[0] ?? null;

  const startQuickFix = useCallback((trade: BookableTrade) => {
    setDraft((d) =>
      d.mode === 'quick' && d.trade === trade
        ? d
        : { ...EMPTY, homeId: d.homeId, mode: 'quick', trade, quantities: {}, when: d.when, slotStart: d.slotStart },
    );
  }, []);
  const startWithService = useCallback((trade: BookableTrade, serviceId: string) => {
    setDraft((d) => {
      const same = d.mode === 'quick' && d.trade === trade;
      const quantities = same ? { ...d.quantities } : {};
      quantities[serviceId] = Math.max(quantities[serviceId] ?? 0, 1);
      return { ...EMPTY, homeId: d.homeId, mode: 'quick', trade, quantities, when: d.when, slotStart: d.slotStart };
    });
  }, []);
  const startProblem = useCallback((trade: BookableTrade | null) => {
    setDraft((d) => ({
      ...EMPTY,
      homeId: d.homeId,
      mode: 'problem',
      trade: trade ?? (d.mode === 'problem' ? d.trade : null),
      description: d.mode === 'problem' ? d.description : '',
      // A diagnosis visit is always scheduled.
      when: d.when === 'slot' ? 'slot' : null,
      slotStart: d.when === 'slot' ? d.slotStart : null,
    }));
  }, []);
  const startAppliances = useCallback(() => {
    setDraft((d) => ({
      ...EMPTY,
      homeId: d.homeId,
      mode: 'problem',
      trade: 'appliances',
      appliances: d.mode === 'problem' && d.trade === 'appliances' ? d.appliances : [],
      // An inspection visit is always scheduled.
      when: d.when === 'slot' ? 'slot' : null,
      slotStart: d.when === 'slot' ? d.slotStart : null,
    }));
  }, []);
  const setAppliances = useCallback((appliances: ApplianceInput[]) => setDraft((d) => ({ ...d, appliances })), []);
  const setTrade = useCallback((trade: BookableTrade) => setDraft((d) => ({ ...d, trade })), []);
  const setQuantity = useCallback((serviceId: string, quantity: number) => {
    setDraft((d) => {
      const quantities = { ...d.quantities };
      if (quantity <= 0) delete quantities[serviceId];
      else quantities[serviceId] = Math.min(quantity, 10);
      return { ...d, quantities };
    });
  }, []);
  const setDescription = useCallback((description: string) => setDraft((d) => ({ ...d, description })), []);
  const setSlot = useCallback((slotStart: string) => setDraft((d) => ({ ...d, when: 'slot', slotStart })), []);
  const setNow = useCallback(() => setDraft((d) => ({ ...d, when: 'now', slotStart: null })), []);
  const setHome = useCallback((homeId: string) => setDraft((d) => ({ ...d, homeId })), []);
  const reset = useCallback(() => setDraft((d) => ({ ...EMPTY, homeId: d.homeId })), []);

  const value = useMemo<BookingDraftValue>(() => {
    const lines =
      draft.mode === 'quick'
        ? catalog
            .filter((s) => (draft.quantities[s.id] ?? 0) > 0)
            .map((service) => ({ service, quantity: draft.quantities[service.id]! }))
        : [];
    const diagnosisService =
      draft.mode === 'problem' && draft.trade
        ? (catalog.find((s) => s.trade === draft.trade && s.jobType === 'diagnose_and_fix') ?? null)
        : null;
    const total =
      draft.mode === 'quick'
        ? lines.reduce((sum, l) => sum + l.service.pricePaise * l.quantity, 0)
        : (diagnosisService?.pricePaise ?? null);
    const loadingFirst = data.loading && !data.data;
    const trades = catalog.length
      ? BOOKABLE_TRADES.filter((trade) => catalog.some((s) => s.trade === trade))
      : loadingFirst
        ? []
        : [...BOOKABLE_TRADES];
    return {
      draft,
      homes,
      home,
      catalog,
      mostBookedIds,
      trades,
      loading: data.loading && !data.data,
      error: data.error,
      reload: data.reload,
      startQuickFix,
      startProblem,
      startAppliances,
      setAppliances,
      setTrade,
      setQuantity,
      setDescription,
      setSlot,
      setNow,
      startWithService,
      setHome,
      reset,
      lines,
      diagnosisService,
      total,
      meetsMinimum: draft.mode === 'problem' || (total ?? 0) >= MIN_BOOKING_PAISE,
    };
  }, [draft, homes, home, catalog, mostBookedIds, data.loading, data.data, data.error, data.reload, startQuickFix, startProblem, startAppliances, setAppliances, setTrade, setQuantity, setDescription, setSlot, setNow, startWithService, setHome, reset]);

  return <Ctx value={value}>{children}</Ctx>;
}

export function useBookingDraft(): BookingDraftValue {
  const ctx = use(Ctx);
  if (!ctx) throw new Error('useBookingDraft must be used inside <BookingDraftProvider>');
  return ctx;
}
