import type { SupabaseClient } from '@supabase/supabase-js';
import type { CaseStatus, CityTier, JobType, Trade } from '@fixzeo/shared';

import { BookingError, createRandomUuid, type ApplianceType, type Booking, type BookingAppliance, type BookingClient, type BookingPayment, type MaterialUnit, type CasePhotoKind, type WarrantyClaim, type CatalogService, type HomeSummary, type ExtensionReason, type JobStatus, type LiveStatus, type MaterialFulfilment, type NowAvailability, type SlotAvailability } from './BookingTypes';
import { toGeography } from './Geo';
import { createNotificationApi, mapCaseMaterials, mapJobBill, mapOptionLine, mapPendingApprovals, type RawCaseMaterials, type RawJobBill, type RawOptionLine } from './ShopApi';
import { createWorkshopApi } from './WorkshopApi';

export { run as runSupabaseQuery };

interface ErrorLike {
  message: string;
  code?: string;
}

function toBookingError(error: ErrorLike): BookingError {
  // P0001 = a rule in book_case / cancel_case said no; the message is the reason code.
  if (error.code === 'P0001') return BookingError.fromServerMessage(error.message);
  if (/fetch|network|timeout/i.test(error.message)) return new BookingError('network', error.message);
  return new BookingError('unknown', error.message);
}

async function run<T>(promise: PromiseLike<{ data: T; error: ErrorLike | null }>): Promise<T> {
  let result: { data: T; error: ErrorLike | null };
  try {
    result = await promise;
  } catch (e) {
    throw new BookingError('network', e instanceof Error ? e.message : String(e));
  }
  if (result.error) throw toBookingError(result.error);
  return result.data;
}

const CASE_COLUMNS = `
  id, trade, job_type, status, description, slot_start, slot_end, requested_now, estimate_paise, priority_paise, created_at,
  home:homes(label, address_line),
  items:case_items(service_id, quantity, unit_price_paise, service:services(name_en, name_hi)),
  quote_total_paise, quote_note, quoted_at, quote_decided_at, advice_only, parts_total_paise,
  quote:quote_items(service_id, quantity, unit_price_paise, service:services(name_en, name_hi)),
  quote_parts:quote_parts(part_id, quantity, unit_price_paise, part:parts(name_en, name_hi)),
  payment:job_payments(status, method, total_paise, collected_at),
  rating:job_ratings(stars, tags, comment),
  claims:warranty_claims(id, status, description, resolution_note, created_at),
  photos:case_photos(path, kind),
  appliances:case_appliances(appliance_type, brand, age_years, problem, type:appliance_types(name_en, name_hi, sort_order))
`;

type ApplianceRow = {
  appliance_type: string;
  brand: string | null;
  age_years: number | null;
  problem: string;
  type: { name_en: string; name_hi: string; sort_order: number } | null;
};

export function toBookingAppliances(rows: ApplianceRow[] | null): BookingAppliance[] {
  return [...(rows ?? [])]
    .sort((a, b) => (a.type?.sort_order ?? 0) - (b.type?.sort_order ?? 0))
    .map((a) => ({
      type: a.appliance_type,
      name: { en: a.type?.name_en ?? a.appliance_type, hi: a.type?.name_hi ?? a.appliance_type },
      brand: a.brand,
      ageYears: a.age_years,
      problem: a.problem,
    }));
}

type ItemRow = {
  service_id: string;
  quantity: number;
  unit_price_paise: number;
  service: { name_en: string; name_hi: string } | null;
};

const toItem = (i: ItemRow) => ({
  serviceId: i.service_id,
  quantity: i.quantity,
  unitPricePaise: i.unit_price_paise,
  name: { en: i.service?.name_en ?? '', hi: i.service?.name_hi ?? '' },
});

type PartRow = {
  part_id: string;
  quantity: number;
  unit_price_paise: number;
  part: { name_en: string; name_hi: string } | null;
};

type PaymentRow = { status: BookingPayment['status']; method: BookingPayment['method']; total_paise: number; collected_at: string | null };
type RatingRow = { stars: number; tags: string[]; comment: string | null };
type ClaimRow = { id: string; status: WarrantyClaim['status']; description: string; resolution_note: string | null; created_at: string };

/** A one-to-one embed can arrive as an object or a one-item list, depending on the relationship. */
function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

interface CaseRow {
  id: string;
  trade: Trade;
  job_type: JobType;
  status: CaseStatus;
  description: string | null;
  slot_start: string | null;
  slot_end: string | null;
  requested_now: boolean;
  estimate_paise: number | null;
  priority_paise: number;
  created_at: string;
  home: { label: string; address_line: string } | null;
  items: ItemRow[];
  quote_total_paise: number | null;
  quote_note: string | null;
  quoted_at: string | null;
  quote_decided_at: string | null;
  quote: ItemRow[];
  advice_only: boolean;
  parts_total_paise: number;
  quote_parts: PartRow[];
  payment: PaymentRow | PaymentRow[] | null;
  rating: RatingRow | RatingRow[] | null;
  claims: ClaimRow[] | null;
  photos: { path: string; kind: CasePhotoKind }[] | null;
  appliances: ApplianceRow[] | null;
}

function toBooking(row: CaseRow): Booking {
  return {
    id: row.id,
    trade: row.trade,
    jobType: row.job_type,
    status: row.status,
    description: row.description,
    slotStart: row.slot_start,
    slotEnd: row.slot_end,
    requestedNow: row.requested_now,
    estimatePaise: row.estimate_paise,
    priorityPaise: row.priority_paise,
    createdAt: row.created_at,
    home: row.home ? { label: row.home.label, addressLine: row.home.address_line } : null,
    items: row.items.map(toItem),
    quote:
      row.quoted_at && row.quote_total_paise != null
        ? {
            items: row.quote.map(toItem),
            parts: (row.quote_parts ?? []).map((p) => ({
              partId: p.part_id,
              quantity: p.quantity,
              unitPricePaise: p.unit_price_paise,
              name: { en: p.part?.name_en ?? '', hi: p.part?.name_hi ?? '' },
            })),
            partsTotalPaise: row.parts_total_paise ?? 0,
            totalPaise: row.quote_total_paise,
            note: row.quote_note,
            quotedAt: row.quoted_at,
            decidedAt: row.quote_decided_at,
          }
        : null,
    adviceOnly: !!row.advice_only,
    adviceNote: row.advice_only ? row.quote_note : null,
    payment: (() => {
      const p = one(row.payment);
      return p ? { status: p.status, method: p.method, totalPaise: p.total_paise, collectedAt: p.collected_at } : null;
    })(),
    rating: (() => {
      const r = one(row.rating);
      return r ? { stars: r.stars, tags: r.tags ?? [], comment: r.comment } : null;
    })(),
    claims: [...(row.claims ?? [])]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((c) => ({ id: c.id, status: c.status, description: c.description, resolutionNote: c.resolution_note, createdAt: c.created_at })),
    // Links are made in getBooking (they need a round trip); lists never show photos.
    photos: [],
    appliances: toBookingAppliances(row.appliances),
  };
}

export function createSupabaseBookingClient(supabase: SupabaseClient): BookingClient {
  const workshopApi = createWorkshopApi(supabase, run);
  const notificationApi = createNotificationApi(supabase, run);
  // Short-lived links to pro photos, reused while valid so polling does not reload the image.
  const photoLinks = new Map<string, { url: string; until: number }>();
  async function photoUrl(path: string, bucket = 'pro-photos'): Promise<string | null> {
    const key = `${bucket}/${path}`;
    const cached = photoLinks.get(key);
    if (cached && cached.until > Date.now()) return cached.url;
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 3600);
    if (error || !data) return null;
    photoLinks.set(key, { url: data.signedUrl, until: Date.now() + 50 * 60 * 1000 });
    return data.signedUrl;
  }

  return {
    async getHomes() {
      const [homes, zones] = await Promise.all([
        run(
          supabase
            .from('homes')
            .select('id, label, address_line, landmark, pincode, zone:zones(city_tier)')
            .order('created_at'),
        ),
        run(supabase.from('zones').select('city_tier').eq('is_active', true).order('created_at').limit(1)),
      ]);
      const launchTier = (zones?.[0]?.city_tier ?? 2) as CityTier;
      return (homes as unknown as {
        id: string;
        label: string;
        address_line: string;
        landmark: string | null;
        pincode: string;
        zone: { city_tier: number } | null;
      }[]).map<HomeSummary>((h) => ({
        id: h.id,
        label: h.label,
        addressLine: h.address_line,
        landmark: h.landmark,
        pincode: h.pincode,
        cityTier: (h.zone?.city_tier ?? launchTier) as CityTier,
      }));
    },

    async getCatalog(cityTier) {
      const rows = await run(
        supabase
          .from('services')
          .select(
            'id, code, trade, job_type, survey_first, appliance_type, name_en, name_hi, unit_en, unit_hi, description_en, description_hi, category:service_categories(code, name_en, name_hi, sort_order), prices:rate_card!inner(price_paise)',
          )
          .eq('is_active', true)
          .eq('prices.city_tier', cityTier)
          .order('trade')
          .order('sort_order'),
      );
      return (rows as unknown as {
        id: string;
        code: string;
        trade: Trade;
        job_type: JobType;
        survey_first: boolean;
        appliance_type: string | null;
        name_en: string;
        name_hi: string;
        unit_en: string | null;
        unit_hi: string | null;
        description_en: string | null;
        description_hi: string | null;
        category: { code: string; name_en: string; name_hi: string; sort_order: number } | null;
        prices: { price_paise: number }[];
      }[]).map<CatalogService>((s) => ({
        id: s.id,
        code: s.code,
        trade: s.trade,
        jobType: s.job_type,
        name: { en: s.name_en, hi: s.name_hi },
        unit: s.unit_en ? { en: s.unit_en, hi: s.unit_hi ?? s.unit_en } : null,
        description: s.description_en ? { en: s.description_en, hi: s.description_hi ?? s.description_en } : null,
        category: s.category ? { code: s.category.code, name: { en: s.category.name_en, hi: s.category.name_hi }, sortOrder: s.category.sort_order } : null,
        pricePaise: s.prices[0]?.price_paise ?? 0,
        surveyFirst: !!s.survey_first,
        applianceType: s.appliance_type ?? null,
      }));
    },

    async listBookings() {
      const rows = await run(
        supabase.from('cases').select(CASE_COLUMNS).order('created_at', { ascending: false }).limit(50),
      );
      return (rows as unknown as CaseRow[]).map(toBooking);
    },

    async getBooking(id) {
      const row = await run(supabase.from('cases').select(CASE_COLUMNS).eq('id', id).maybeSingle());
      if (!row) throw new BookingError('not_found');
      const raw = row as unknown as CaseRow;
      const booking = toBooking(raw);
      const links = await Promise.all((raw.photos ?? []).map(async (p) => ({ url: await photoUrl(p.path, 'case-photos'), kind: p.kind })));
      booking.photos = links.flatMap((l) => (l.url ? [{ url: l.url, kind: l.kind }] : []));
      return booking;
    },

    async applianceTypes() {
      const rows = await run(supabase.from('appliance_types').select('code, name_en, name_hi').eq('is_active', true).order('sort_order'));
      return (rows as unknown as { code: string; name_en: string; name_hi: string }[]).map((r) => ({
        code: r.code,
        name: { en: r.name_en, hi: r.name_hi },
      }));
    },

    async applianceCoverage() {
      return ((await run(supabase.rpc('appliance_coverage'))) ?? []) as string[];
    },

    async book(b) {
      if (b.appliances?.length) {
        const booked = await run(
          supabase.rpc('book_appliances', {
            p_case_id: b.id,
            p_home_id: b.homeId,
            p_appliances: b.appliances.map((a) => ({ type: a.type, brand: a.brand, age_years: a.ageYears, fault: a.fault, problem: a.problem })),
            p_slot_start: b.slotStart,
          }),
        );
        return booked as string;
      }
      const id = await run(
        supabase.rpc('book_case', {
          p_case_id: b.id,
          p_home_id: b.homeId,
          p_trade: b.trade,
          p_items: b.items.map((i) => ({ service_id: i.serviceId, quantity: i.quantity })),
          p_slot_start: b.slotStart,
          p_description: b.description ?? null,
        }),
      );
      return id as string;
    },

    async cancel(id) {
      await run(supabase.rpc('cancel_case', { p_case_id: id }));
    },

    async liveStatus(caseId) {
      const raw = (await run(supabase.rpc('booking_live_status', { p_case_id: caseId }))) as {
        job_id: string;
        status: LiveStatus['status'];
        search_started_at: string;
        pros_alerted: number;
        start_code: string | null;
        accepted_at: string | null;
        en_route_at: string | null;
        arrived_at: string | null;
        started_at: string | null;
        work_done_at: string | null;
        pro: { id: string; name: string; level: number; jobs_done: number; photo_path: string | null; verified: boolean; rating_avg: number | null; rating_count: number } | null;
        visit_no: number;
        next_visit_start: string | null;
        next_visit_end: string | null;
        late: boolean;
        search_expired: boolean;
        extension: { id: string; reason: ExtensionReason; done: string; left: string; slot_start: string; slot_end: string } | null;
        crew: { name: string; leader_name: string } | null;
        partners: { name: string; level: number; photo_path: string | null; verified: boolean }[] | null;
        bringing: { name_en: string; name_hi: string; quantity: number; price_paise: number | null }[] | null;
      } | null;
      if (!raw) return null;
      const times: LiveStatus['times'] = {};
      if (raw.accepted_at) times.accepted = raw.accepted_at;
      if (raw.en_route_at) times.en_route = raw.en_route_at;
      if (raw.arrived_at) times.arrived = raw.arrived_at;
      if (raw.started_at) times.started = raw.started_at;
      if (raw.work_done_at) times.work_done = raw.work_done_at;
      return {
        jobId: raw.job_id,
        status: raw.status,
        searchStartedAt: raw.search_started_at,
        prosAlerted: raw.pros_alerted,
        startCode: raw.start_code,
        pro: raw.pro
          ? {
              id: raw.pro.id,
              name: raw.pro.name,
              level: raw.pro.level,
              jobsDone: raw.pro.jobs_done,
              photoUrl: raw.pro.photo_path ? await photoUrl(raw.pro.photo_path) : null,
              verified: !!raw.pro.verified,
              ratingAvg: raw.pro.rating_avg == null ? null : Number(raw.pro.rating_avg),
              ratingCount: raw.pro.rating_count ?? 0,
            }
          : null,
        times,
        visitNo: raw.visit_no ?? 1,
        nextVisit: raw.next_visit_start ? { start: raw.next_visit_start, end: raw.next_visit_end } : null,
        late: !!raw.late,
        searchExpired: !!raw.search_expired,
        bringing: (raw.bringing ?? []).map((b) => ({ partId: '', name: { en: b.name_en, hi: b.name_hi }, quantity: b.quantity, pricePaise: b.price_paise })),
        crew: raw.crew ? { name: raw.crew.name, leaderName: raw.crew.leader_name } : null,
        partners: await Promise.all(
          (raw.partners ?? []).map(async (p) => ({
            name: p.name,
            level: p.level,
            verified: !!p.verified,
            photoUrl: p.photo_path ? await photoUrl(p.photo_path) : null,
          })),
        ),
        extension: raw.extension
          ? {
              id: raw.extension.id,
              reason: raw.extension.reason,
              done: raw.extension.done,
              left: raw.extension.left,
              slotStart: raw.extension.slot_start,
              slotEnd: raw.extension.slot_end,
            }
          : null,
      };
    },

    async respondQuote(caseId, approve) {
      await run(supabase.rpc('respond_quote', { p_case_id: caseId, p_approve: approve }));
    },
    async caseMaterials(caseId) {
      return mapCaseMaterials((await run(supabase.rpc('case_materials', { p_case_id: caseId }))) as RawCaseMaterials | null);
    },
    async materialEstimate(homeId, items) {
      const raw = (await run(
        supabase.rpc('material_estimate', {
          p_home_id: homeId,
          p_items: items.map((i) => ({ service_id: i.serviceId, quantity: i.quantity })),
        }),
      )) as {
        estimated_paise: number;
        complete: boolean;
        materials: { part_id: string; name_en: string; name_hi: string; unit: MaterialUnit; qty: number; unit_price_paise: number | null; total_paise: number | null; available: boolean }[];
      };
      return {
        basis: 'estimated',
        estimatedPaise: Number(raw.estimated_paise),
        complete: raw.complete,
        materials: raw.materials.map((m) => ({
          partId: m.part_id,
          nameEn: m.name_en,
          nameHi: m.name_hi,
          unit: m.unit,
          qty: Number(m.qty),
          unitPricePaise: m.unit_price_paise,
          totalPaise: m.total_paise,
          available: m.available,
        })),
      };
    },
    async slotAvailability(homeId, trade) {
      const rows = (await run(supabase.rpc('slot_availability', { p_home_id: homeId, p_trade: trade }))) as SlotAvailability[] | null;
      return (rows ?? []).map((r) => ({ start: r.start, date: r.date, hour: Number(r.hour), available: r.available }));
    },
    async materialOptions(caseId) {
      const raw = (await run(supabase.rpc('customer_material_options', { p_case_id: caseId }))) as
        | {
            shop_id: string;
            name: string;
            pincode: string;
            distance_m: number;
            open_now: boolean | null;
            closes_at: string | null;
            all_covered: boolean;
            total_paise: number;
            lines: RawOptionLine[];
            suitable?: boolean;
            recommended: boolean;
            fulfilment_options: MaterialFulfilment[];
          }[]
        | null;
      return (raw ?? []).map((o) => ({
        shopId: o.shop_id,
        name: o.name,
        pincode: o.pincode,
        distanceM: o.distance_m,
        openNow: o.open_now,
        closesAt: o.closes_at,
        allCovered: o.all_covered,
        totalPaise: Number(o.total_paise),
        lines: o.lines.map(mapOptionLine),
        suitable: o.suitable ?? false,
        recommended: o.recommended,
        fulfilmentOptions: o.fulfilment_options,
      }));
    },
    async approveLocalMaterial(itemId, expectedPaise) {
      const r = (await run(
        supabase.rpc('customer_approve_local', { p_item_id: itemId, p_expected_paise: expectedPaise ?? null }),
      )) as { total_paise: number };
      return { totalPaise: Number(r.total_paise) };
    },
    async flagLocalPurchase(itemId, detail) {
      await run(supabase.rpc('customer_flag_local_purchase', { p_item_id: itemId, p_detail: detail }));
    },
    async materialReceiptUrl(path) {
      const { data, error } = await supabase.storage.from('material-receipts').createSignedUrl(path, 300);
      return error ? null : data.signedUrl;
    },
    productPhotoUrl(path) {
      return supabase.storage.from('shop-products').getPublicUrl(path).data.publicUrl;
    },
    ...notificationApi,
    async pendingApprovals() {
      return mapPendingApprovals(await run(supabase.rpc('my_pending_approvals')));
    },
    async registerPushToken(token, platform) {
      await run(supabase.rpc('register_push_token', { p_token: token, p_platform: platform, p_app: 'customer' }));
    },
    async unregisterPushToken(token) {
      await run(supabase.rpc('unregister_push_token', { p_token: token }));
    },
    async approveMaterials(caseId, input) {
      const r = (await run(
        supabase.rpc('customer_approve_materials', {
          p_case_id: caseId,
          p_shop_id: input?.shopId ?? null,
          p_fulfilment: input?.fulfilment ?? null,
          p_expected_paise: input?.expectedPaise ?? null,
        }),
      )) as { items: number; total_paise: number };
      return { items: Number(r.items), totalPaise: Number(r.total_paise) };
    },
    async jobBill(caseId) {
      return mapJobBill((await run(supabase.rpc('job_bill', { p_case_id: caseId }))) as RawJobBill);
    },
    async decideMaterial(itemId, approve) {
      await run(supabase.rpc('customer_decide_material', { p_item_id: itemId, p_approve: approve }));
    },
    async raiseSos(jobId, where) {
      return run(
        supabase.rpc('raise_sos', {
          p_job_id: jobId,
          p_lat: where?.lat ?? null,
          p_lng: where?.lng ?? null,
          p_accuracy_m: where?.accuracyM == null ? null : Math.round(where.accuracyM),
        }),
      ) as Promise<string>;
    },
    async mostBookedServices() {
      const rows = (await run(supabase.rpc('most_booked_services', { p_days: 30, p_limit: 8 }))) as { service_id: string }[] | null;
      return (rows ?? []).map((r) => r.service_id);
    },
    async nowAvailability(homeId, trade) {
      return (await run(supabase.rpc('now_availability', { p_home_id: homeId, p_trade: trade }))) as NowAvailability;
    },
    async retryNowSearch(caseId) {
      await run(supabase.rpc('retry_now_search', { p_case_id: caseId }));
    },
    async moveNowToSlot(caseId, slotStart) {
      await run(supabase.rpc('move_now_to_slot', { p_case_id: caseId, p_slot_start: slotStart }));
    },
    async addPriority(caseId, paise) {
      await run(supabase.rpc('add_priority', { p_case_id: caseId, p_paise: paise }));
    },
    async respondExtension(extensionId, approve) {
      await run(supabase.rpc('respond_extension', { p_id: extensionId, p_approve: approve }));
    },
    async liveLocation(jobId) {
      const rows = (await run(supabase.rpc('job_live_location', { p_job_id: jobId }))) as {
        job_status: JobStatus;
        home_id: string;
        home_lat: number | null;
        home_lng: number | null;
        expert_lat: number | null;
        expert_lng: number | null;
        expert_at: string | null;
      }[];
      const r = rows[0];
      if (!r) return null;
      return {
        jobStatus: r.job_status,
        homeId: r.home_id,
        home: r.home_lat != null && r.home_lng != null ? { lat: r.home_lat, lng: r.home_lng } : null,
        expert: r.expert_lat != null && r.expert_lng != null && r.expert_at ? { lat: r.expert_lat, lng: r.expert_lng, at: r.expert_at } : null,
      };
    },
    async pinHome(homeId, where) {
      await run(supabase.from('homes').update({ location: toGeography(where) }).eq('id', homeId));
    },
    async rateJob(caseId, stars, tags, comment) {
      await run(supabase.rpc('rate_job', { p_case_id: caseId, p_stars: stars, p_tags: tags, p_comment: comment }));
    },
    async reportProblem(caseId, description) {
      return (await run(supabase.rpc('report_problem', { p_case_id: caseId, p_description: description }))) as string;
    },
    workshop: (caseId) => workshopApi.read(caseId),
    respondWorkshop: (caseId, approve) => workshopApi.respond(caseId, approve),
    async attachPhotos(caseId, photos) {
      if (!photos.length) return;
      const { data } = await supabase.auth.getSession();
      if (!data.session) throw new BookingError('unknown', 'Not signed in');
      const uid = data.session.user.id;
      const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
      const items: { path: string; kind: CasePhotoKind }[] = [];
      for (const { photo, kind } of photos.slice(0, 4)) {
        const type = photo.mimeType && TYPES[photo.mimeType] ? photo.mimeType : 'image/jpeg';
        const path = `${uid}/${caseId}/${createRandomUuid()}.${TYPES[type]}`;
        let body: ArrayBuffer;
        try {
          body = await (await fetch(photo.uri)).arrayBuffer();
        } catch {
          throw new BookingError('unknown', 'Could not read the photo');
        }
        const { error } = await supabase.storage.from('case-photos').upload(path, body, { contentType: type, upsert: false });
        if (error) throw new BookingError('unknown', error.message);
        items.push({ path, kind });
      }
      await run(supabase.rpc('add_case_photos', { p_case_id: caseId, p_items: items }));
    },
    async offerToPreferredPro(caseId, proId) {
      return (await run(supabase.rpc('offer_to_preferred_pro', { p_case_id: caseId, p_pro_id: proId }))) as boolean;
    },
  };
}

/** Used in release builds without a backend: every call fails clearly. */
export function createUnconfiguredBookingClient(): BookingClient {
  const fail = () => Promise.reject(new BookingError('not_configured'));
  return { getHomes: fail, getCatalog: fail, mostBookedServices: fail, listBookings: fail, getBooking: fail, book: fail, cancel: fail, liveStatus: fail, nowAvailability: fail, slotAvailability: fail, materialOptions: fail, approveMaterials: fail, approveLocalMaterial: fail, flagLocalPurchase: fail, materialReceiptUrl: fail, productPhotoUrl: () => '', registerPushToken: fail, unregisterPushToken: fail, notifications: fail, notificationCounts: fail, markNotificationsRead: fail, onNotification: () => () => undefined, pendingApprovals: fail, jobBill: fail, retryNowSearch: fail, moveNowToSlot: fail, addPriority: fail, respondQuote: fail, caseMaterials: fail, materialEstimate: fail, decideMaterial: fail, raiseSos: fail, respondExtension: fail, liveLocation: fail, pinHome: fail, rateJob: fail, reportProblem: fail, attachPhotos: fail, offerToPreferredPro: fail, applianceTypes: fail, applianceCoverage: fail, workshop: fail, respondWorkshop: fail };
}
