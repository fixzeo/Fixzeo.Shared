import type { SupabaseClient } from '@supabase/supabase-js';

import { BookingError, createRandomUuid, type PhotoFile, type WorkshopOrder, type WorkshopShopOption, type WorkshopStatus } from './BookingTypes';

const PHOTO_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const BUCKET = 'workshop-photos';

interface RawOrder {
  id: string;
  status: WorkshopStatus;
  declared_value_paise: number;
  promised_days: number;
  promised_hours: number;
  due_at: string | null;
  overdue: boolean;
  pickup_code: string | null;
  delivery_code: string | null;
  shop: { name: string; address: string; phone: string; hours: string | null };
  events: { stage: WorkshopStatus; photos: string[]; note: string | null; at: string }[];
}

/** The workshop order of a booking, with signed links to every photo (cached while valid). Null when there is none. */
export function createWorkshopApi(supabase: SupabaseClient, run: <T>(query: PromiseLike<{ data: T; error: { message: string } | null }>) => Promise<T>) {
  const links = new Map<string, { url: string; until: number }>();
  async function link(path: string): Promise<string | null> {
    const cached = links.get(path);
    if (cached && cached.until > Date.now()) return cached.url;
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
    if (error || !data) return null;
    links.set(path, { url: data.signedUrl, until: Date.now() + 50 * 60 * 1000 });
    return data.signedUrl;
  }

  /** Upload the photos to <case id>/<order id>/ and return their paths, ready for the server call. */
  async function upload(order: WorkshopOrder, photos: PhotoFile[]): Promise<string[]> {
    const paths: string[] = [];
    for (const photo of photos.slice(0, 4)) {
      const type = photo.mimeType && PHOTO_TYPES[photo.mimeType] ? photo.mimeType : 'image/jpeg';
      const path = `${order.caseId}/${order.id}/${createRandomUuid()}.${PHOTO_TYPES[type]}`;
      let body: ArrayBuffer;
      try {
        body = await (await fetch(photo.uri)).arrayBuffer();
      } catch {
        throw new BookingError('unknown', 'Could not read the photo');
      }
      const { error } = await supabase.storage.from(BUCKET).upload(path, body, { contentType: type, upsert: false });
      if (error) throw new BookingError('unknown', error.message);
      paths.push(path);
    }
    return paths;
  }

  return {
    async read(caseId: string): Promise<WorkshopOrder | null> {
      const raw = (await run(supabase.rpc('workshop_for_case', { p_case_id: caseId }))) as RawOrder | null;
      if (!raw) return null;
      return {
        id: raw.id,
        caseId,
        status: raw.status,
        declaredValuePaise: raw.declared_value_paise,
        promisedDays: raw.promised_days,
        promisedHours: raw.promised_hours,
        dueAt: raw.due_at,
        overdue: raw.overdue,
        pickupCode: raw.pickup_code,
        deliveryCode: raw.delivery_code,
        shop: raw.shop,
        events: await Promise.all(
          raw.events.map(async (e) => ({
            stage: e.stage,
            photoUrls: (await Promise.all(e.photos.map(link))).flatMap((u) => (u ? [u] : [])),
            note: e.note,
            at: e.at,
          })),
        ),
      };
    },
    async respond(caseId: string, approve: boolean) {
      await run(supabase.rpc('workshop_respond', { p_case_id: caseId, p_approve: approve }));
    },
    async shops(jobId: string): Promise<WorkshopShopOption[]> {
      const raw = (await run(supabase.rpc('workshop_shops', { p_job_id: jobId }))) as {
        id: string;
        name: string;
        address: string;
        phone: string;
        hours: string | null;
        value_cap_paise: number;
      }[];
      return (raw ?? []).map((s) => ({ id: s.id, name: s.name, address: s.address, phone: s.phone, hours: s.hours, valueCapPaise: s.value_cap_paise }));
    },
    async propose(jobId: string, shopId: string, valuePaise: number) {
      await run(supabase.rpc('workshop_propose', { p_job_id: jobId, p_shop_id: shopId, p_value_paise: valuePaise }));
    },
    async pickup(order: WorkshopOrder, code: string, photos: PhotoFile[], note: string | null) {
      const paths = await upload(order, photos);
      await run(supabase.rpc('workshop_pickup', { p_order_id: order.id, p_code: code, p_photos: paths, p_note: note }));
    },
    async stage(order: WorkshopOrder, to: string, photos: PhotoFile[], note: string | null) {
      const paths = await upload(order, photos);
      await run(supabase.rpc('workshop_stage', { p_order_id: order.id, p_to: to, p_photos: paths, p_note: note }));
    },
    async deliver(order: WorkshopOrder, code: string, photos: PhotoFile[], note: string | null) {
      const paths = await upload(order, photos);
      await run(supabase.rpc('workshop_deliver', { p_order_id: order.id, p_code: code, p_photos: paths, p_note: note }));
    },
  };
}
