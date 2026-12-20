import type { SupabaseClient } from '@supabase/supabase-js';

import {
  BookingError,
  createRandomUuid,
  type AppNotification,
  type CaseMaterials,
  type JobBill,
  type MaterialFulfilment,
  type NotificationCounts,
  type ShopRepair,
  type ShopLedger,
  type ShopClosedReason,
  type ShopDay,
  type SuggestedMaterial,
  type ShopLedgerEntry,
  type ShopSettlement,
  type MaterialItem,
  type MaterialShopOption,
  type MyShop,
  type PhotoFile,
  type ShopCatalogueItem,
  type ShopClient,
  type ShopDetailsInput,
  type ShopDocumentKind,
  type ShopOrder,
  type ShopPartProposal,
  type ShopStockHistory,
} from './BookingTypes';

const PHOTO_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const BUCKET = 'shop-docs';

interface RawShop {
  id: string;
  name: string;
  address: string;
  pincode: string;
  lat: number;
  lng: number;
  phone: string;
  email: string | null;
  owner_name: string | null;
  gst_no: string | null;
  abilities: MyShop['abilities'];
  categories: MyShop['categories'];
  appliances: string[];
  service_radius_m: number;
  delivers: boolean;
  status: MyShop['status'];
  note: string | null;
  submitted_at: string | null;
  role: 'owner' | 'staff';
  payout_holder: string | null;
  payout_ifsc: string | null;
  payout_upi: string | null;
  payout_account_last4: string | null;
  schedule: MyShop['schedule'];
  pincodes: string[];
  documents: MyShop['documents'];
  missing_documents: ShopDocumentKind[];
}

interface RawCatalogueItem {
  part_id: string;
  code: string;
  name_en: string;
  name_hi: string;
  trade: string;
  unit: ShopCatalogueItem['unit'];
  stocked: boolean;
  price_paise: number | null;
  stock_qty: number | null;
  reserved_qty: number | null;
  is_available: boolean | null;
  brand: string | null;
}

interface RawProposal {
  part_id: string;
  name: string;
  trade: string;
  unit: ShopPartProposal['unit'];
  status: ShopPartProposal['status'];
  note: string | null;
  merged_into_name: string | null;
  created_at: string;
}

interface RawShopOption {
  shop_id: string;
  name: string;
  address: string;
  pincode: string;
  phone: string;
  delivers: boolean;
  distance_m: number;
  open_now: boolean | null;
  closes_at: string | null;
  next_open: string | null;
  closed_reason: ShopClosedReason | null;
  all_covered: boolean;
  covered: number;
  total_paise: number;
  lines: { part_id: string; qty: number; price_paise: number | null; available_qty: number; enough: boolean }[];
  distance_pro_m?: number | null;
  recommended?: boolean;
  fulfilment_options?: MaterialFulfilment[];
}

export interface RawJobBill {
  status: JobBill['status'];
  method: JobBill['method'];
  labour_paise: number;
  parts_paise: number;
  priority_paise: number;
  materials_paise: number;
  total_paise: number;
  open_materials: number;
  pro_paise: number | null;
}

/** The bill of a booking, as the customer and the expert both see it. */
export function mapJobBill(r: RawJobBill): JobBill {
  return {
    status: r.status,
    method: r.method,
    labourPaise: Number(r.labour_paise),
    partsPaise: Number(r.parts_paise),
    priorityPaise: Number(r.priority_paise),
    materialsPaise: Number(r.materials_paise),
    totalPaise: Number(r.total_paise),
    openMaterials: Number(r.open_materials),
    proPaise: r.pro_paise == null ? null : Number(r.pro_paise),
  };
}

export interface RawMaterialItem {
  id: string;
  part_id: string;
  name_en: string;
  name_hi: string;
  unit: MaterialItem['unit'];
  status: MaterialItem['status'];
  extra: boolean;
  qty_needed: number;
  qty_confirmed: number;
  qty_handed: number | null;
  qty_received: number | null;
  qty_issued: number;
  qty_consumed: number;
  qty_return_sent: number;
  qty_return_received: number;
  est_unit_price_paise: number | null;
  issue_price_paise: number | null;
  approved_qty: number | null;
  approved_unit_price_paise: number | null;
  approval_needed: boolean;
  order_id: string | null;
  shop_id: string | null;
  shop_name: string | null;
  shop_address: string | null;
  shop_phone: string | null;
  reserve_until: string | null;
  own_shop?: boolean;
  respond_by?: string | null;
  shop_declined?: boolean;
  excluded_shop_ids?: string[] | null;
  proposal_pending?: boolean;
  proposed_shop_id?: string | null;
  proposed_shop_name?: string | null;
  proposed_unit_price_paise?: number | null;
  proposed_total_paise?: number | null;
  proposed_fulfilment?: MaterialFulfilment | null;
  proposed_shop_delivers?: boolean | null;
  fulfilment?: MaterialFulfilment | null;
}

export interface RawCaseMaterials {
  request_id: string;
  status: CaseMaterials['status'];
  origin: CaseMaterials['origin'];
  approved_at: string | null;
  billable_paise: number;
  items: RawMaterialItem[];
}

/** The materials of a booking as the apps show them (customer, expert and staff share this). */
export function mapCaseMaterials(raw: RawCaseMaterials | null): CaseMaterials | null {
  if (!raw) return null;
  return {
    requestId: raw.request_id,
    status: raw.status,
    origin: raw.origin,
    approvedAt: raw.approved_at,
    billablePaise: Number(raw.billable_paise),
    items: raw.items.map<MaterialItem>((i) => ({
      id: i.id,
      partId: i.part_id,
      nameEn: i.name_en,
      nameHi: i.name_hi,
      unit: i.unit,
      status: i.status,
      extra: i.extra,
      qtyNeeded: Number(i.qty_needed),
      qtyConfirmed: Number(i.qty_confirmed),
      qtyHanded: i.qty_handed == null ? null : Number(i.qty_handed),
      qtyReceived: i.qty_received == null ? null : Number(i.qty_received),
      qtyIssued: Number(i.qty_issued),
      qtyConsumed: Number(i.qty_consumed),
      qtyReturnSent: Number(i.qty_return_sent),
      qtyReturnReceived: Number(i.qty_return_received),
      estUnitPricePaise: i.est_unit_price_paise,
      issuePricePaise: i.issue_price_paise,
      approvedQty: i.approved_qty == null ? null : Number(i.approved_qty),
      approvedUnitPricePaise: i.approved_unit_price_paise,
      approvalNeeded: i.approval_needed,
      orderId: i.order_id,
      shopId: i.shop_id,
      shopName: i.shop_name,
      shopAddress: i.shop_address,
      shopPhone: i.shop_phone,
      reserveUntil: i.reserve_until,
      ownShop: i.own_shop ?? false,
      respondBy: i.respond_by ?? null,
      shopDeclined: i.shop_declined ?? false,
      excludedShopIds: i.excluded_shop_ids ?? [],
      proposalPending: i.proposal_pending ?? false,
      proposedShopId: i.proposed_shop_id ?? null,
      proposedShopName: i.proposed_shop_name ?? null,
      proposedUnitPricePaise: i.proposed_unit_price_paise ?? null,
      proposedTotalPaise: i.proposed_total_paise == null ? null : Number(i.proposed_total_paise),
      proposedFulfilment: i.proposed_fulfilment ?? null,
      proposedShopDelivers: i.proposed_shop_delivers ?? false,
      fulfilment: i.fulfilment ?? null,
    })),
  };
}

interface RawShopStatus {
  open: boolean;
  scheduled: boolean;
  reason: ShopClosedReason | null;
  note: string | null;
  closes_at: string | null;
  next_open: string | null;
  timezone: string;
}

interface RawShopAvailability {
  timezone: string;
  manual_closed: boolean;
  closed_until: string | null;
  closed_reason: string | null;
  schedule: ShopDay[];
  special: { date: string; closed: boolean; opens: string | null; closes: string | null; note: string | null }[];
  status: RawShopStatus;
}

interface RawShopLedger {
  unsettled_paise: number;
  settled_paise: number;
  frequency: string;
  entries: { id: number; kind: ShopLedgerEntry['kind']; amount_paise: number; created_at: string; item: string | null; settled: boolean }[];
  settlements: { id: string; amount_paise: number; status: ShopSettlement['status']; reference: string | null; created_at: string; paid_at: string | null }[];
}

interface RawShopOrder {
  order_id: string;
  status: ShopOrder['status'];
  created_at: string;
  reserve_until: string | null;
  pro_name: string;
  own_shop?: boolean;
  fulfilment?: MaterialFulfilment;
  delivery_area?: string | null;
  items: {
    id: string;
    name_en: string;
    name_hi: string;
    unit: MaterialItem['unit'];
    status: MaterialItem['status'];
    qty_needed: number;
    qty_confirmed: number;
    qty_handed: number | null;
    qty_issued: number;
    qty_consumed: number;
    qty_return_sent: number;
    qty_return_received: number;
    unit_price_paise: number | null;
    extra: boolean;
    approval_needed: boolean;
    respond_by?: string | null;
  }[];
}

/** The server takes snake_case keys; only the keys the caller set are sent, so nothing else changes. */
export function toShopPayload(input: ShopDetailsInput): Record<string, unknown> {
  const map: Record<keyof ShopDetailsInput, string> = {
    name: 'name',
    ownerName: 'owner_name',
    phone: 'phone',
    email: 'email',
    address: 'address',
    pincode: 'pincode',
    lat: 'lat',
    lng: 'lng',
    abilities: 'abilities',
    categories: 'categories',
    appliances: 'appliances',
    gstNo: 'gst_no',
    serviceRadiusM: 'service_radius_m',
    delivers: 'delivers',
    payoutHolder: 'payout_holder',
    payoutIfsc: 'payout_ifsc',
    payoutUpi: 'payout_upi',
    payoutAccountLast4: 'payout_account_last4',
    schedule: 'schedule',
    pincodes: 'pincodes',
  };
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(map) as (keyof ShopDetailsInput)[]) {
    if (input[key] !== undefined) out[map[key]] = input[key];
  }
  return out;
}

interface RawNotification {
  id: string;
  kind: AppNotification['kind'];
  params: Record<string, unknown>;
  created_at: string;
  read: boolean;
}

interface RawNotificationCounts {
  unread: number;
  offers: number;
  shop_orders: Record<string, number>;
  shop_repairs: Record<string, number>;
}

interface RawShopRepair {
  order_id: string;
  status: string;
  appliances: string[];
  pro_name: string;
  declared_value_paise: number;
  promised_days: number | null;
  due_at: string | null;
  created_at: string;
  updated_at: string;
  stages: { stage: string; at: string }[];
}

export function createShopApi(
  supabase: SupabaseClient,
  run: <T>(query: PromiseLike<{ data: T; error: { message: string } | null }>) => Promise<T>,
): ShopClient {
  return {
    async myShops() {
      const raw = (await run(supabase.rpc('my_shops'))) as RawShop[] | null;
      return (raw ?? []).map<MyShop>((s) => ({
        id: s.id,
        name: s.name,
        address: s.address,
        pincode: s.pincode,
        lat: s.lat,
        lng: s.lng,
        phone: s.phone,
        email: s.email,
        ownerName: s.owner_name,
        gstNo: s.gst_no,
        abilities: s.abilities,
        categories: s.categories,
        appliances: s.appliances,
        serviceRadiusM: s.service_radius_m,
        delivers: s.delivers,
        status: s.status,
        note: s.note,
        submittedAt: s.submitted_at,
        role: s.role,
        payoutHolder: s.payout_holder,
        payoutIfsc: s.payout_ifsc,
        payoutUpi: s.payout_upi,
        payoutAccountLast4: s.payout_account_last4,
        schedule: s.schedule,
        pincodes: s.pincodes,
        documents: s.documents,
        missingDocuments: s.missing_documents,
      }));
    },
    async registerShop(input) {
      return (await run(supabase.rpc('shop_register', { p_shop: toShopPayload(input) }))) as string;
    },
    async updateShop(shopId, input) {
      await run(supabase.rpc('shop_update', { p_shop_id: shopId, p_data: toShopPayload(input) }));
    },
    async addShopDocument(shopId, kind, photo: PhotoFile) {
      const type = photo.mimeType && PHOTO_TYPES[photo.mimeType] ? photo.mimeType : 'image/jpeg';
      const path = `${shopId}/${createRandomUuid()}.${PHOTO_TYPES[type]}`;
      let body: ArrayBuffer;
      try {
        body = await (await fetch(photo.uri)).arrayBuffer();
      } catch {
        throw new BookingError('unknown', 'Could not read the photo');
      }
      const { error } = await supabase.storage.from(BUCKET).upload(path, body, { contentType: type, upsert: false });
      if (error) throw new BookingError('unknown', error.message);
      await run(supabase.rpc('shop_add_document', { p_shop_id: shopId, p_kind: kind, p_path: path }));
    },
    async submitShop(shopId) {
      await run(supabase.rpc('shop_submit', { p_shop_id: shopId }));
    },
    async shopCatalogue(shopId, query, trade) {
      const raw = (await run(
        supabase.rpc('shop_catalogue', { p_shop_id: shopId, p_query: query ?? null, p_trade: trade ?? null }),
      )) as RawCatalogueItem[] | null;
      return (raw ?? []).map<ShopCatalogueItem>((p) => ({
        partId: p.part_id,
        code: p.code,
        nameEn: p.name_en,
        nameHi: p.name_hi,
        trade: p.trade,
        unit: p.unit,
        stocked: p.stocked,
        pricePaise: p.price_paise,
        stockQty: p.stock_qty,
        reservedQty: p.reserved_qty,
        isAvailable: p.is_available,
        brand: p.brand,
      }));
    },
    async setShopStock(shopId, input) {
      await run(
        supabase.rpc('shop_set_stock', {
          p_shop_id: shopId,
          p_part_id: input.partId,
          p_price_paise: input.pricePaise,
          p_stock_qty: input.stockQty,
          p_available: input.available ?? true,
          p_brand: input.brand ?? null,
        }),
      );
    },
    async removeShopStock(shopId, partId) {
      await run(supabase.rpc('shop_remove_stock', { p_shop_id: shopId, p_part_id: partId }));
    },
    async shopStockHistory(shopId, partId) {
      const raw = (await run(supabase.rpc('shop_stock_history', { p_shop_id: shopId, p_part_id: partId }))) as {
        prices: { old_price_paise: number | null; new_price_paise: number; at: string }[];
        moves: { kind: string; stock_delta: number; reserved_delta: number; stock_after: number; at: string }[];
      };
      return {
        prices: raw.prices.map((p) => ({ oldPricePaise: p.old_price_paise, newPricePaise: p.new_price_paise, at: p.at })),
        moves: raw.moves.map((m) => ({
          kind: m.kind,
          stockDelta: m.stock_delta,
          reservedDelta: m.reserved_delta,
          stockAfter: m.stock_after,
          at: m.at,
        })),
      } satisfies ShopStockHistory;
    },
    async proposePart(shopId, input) {
      return (await run(
        supabase.rpc('shop_propose_part', {
          p_shop_id: shopId,
          p_name: input.name,
          p_trade: input.trade,
          p_unit: input.unit ?? 'piece',
        }),
      )) as string;
    },
    async shopProposals(shopId) {
      const raw = (await run(supabase.rpc('shop_my_proposals', { p_shop_id: shopId }))) as RawProposal[] | null;
      return (raw ?? []).map<ShopPartProposal>((p) => ({
        partId: p.part_id,
        name: p.name,
        trade: p.trade,
        unit: p.unit,
        status: p.status,
        note: p.note,
        mergedIntoName: p.merged_into_name,
        createdAt: p.created_at,
      }));
    },
    async shopsForMaterials(query) {
      const raw = (await run(
        supabase.rpc('shops_for_materials', {
          p_lat: query.lat,
          p_lng: query.lng,
          p_items: query.items.map((i) => ({ part_id: i.partId, qty: i.qty })),
          p_pincode: query.pincode ?? null,
          p_sort: query.sort ?? 'nearest',
          p_limit: query.limit ?? 10,
          p_include_closed: query.includeClosed ?? false,
          p_case_id: query.caseId ?? null,
        }),
      )) as RawShopOption[] | null;
      return (raw ?? []).map<MaterialShopOption>((o) => ({
        shopId: o.shop_id,
        name: o.name,
        address: o.address,
        pincode: o.pincode,
        phone: o.phone,
        delivers: o.delivers,
        distanceM: o.distance_m,
        openNow: o.open_now,
        closesAt: o.closes_at,
        nextOpen: o.next_open,
        closedReason: o.closed_reason,
        allCovered: o.all_covered,
        covered: o.covered,
        totalPaise: o.total_paise,
        lines: o.lines.map((l) => ({
          partId: l.part_id,
          qty: l.qty,
          pricePaise: l.price_paise,
          availableQty: l.available_qty,
          enough: l.enough,
        })),
        distanceProM: o.distance_pro_m ?? null,
        recommended: o.recommended ?? false,
        fulfilmentOptions: o.fulfilment_options ?? (o.delivers ? ['pickup', 'delivery'] : ['pickup']),
      }));
    },
    async requestMaterials(jobId, items, origin) {
      return (await run(
        supabase.rpc('pro_request_materials', {
          p_job_id: jobId,
          p_items: items.map((i) => ({ part_id: i.partId, qty: i.qty })),
          p_origin: origin ?? 'service',
        }),
      )) as string;
    },
    async chooseMaterialShop(requestId, shopId, itemIds) {
      return (await run(
        supabase.rpc('pro_choose_shop', { p_request_id: requestId, p_shop_id: shopId, p_item_ids: itemIds ?? null }),
      )) as string;
    },
    async proposeMaterialShop(requestId, shopId, itemIds, fulfilment) {
      await run(
        supabase.rpc('pro_propose_shop', {
          p_request_id: requestId,
          p_shop_id: shopId,
          p_item_ids: itemIds ?? null,
          p_fulfilment: fulfilment ?? 'pickup',
        }),
      );
    },
    async jobBill(caseId) {
      return mapJobBill((await run(supabase.rpc('job_bill', { p_case_id: caseId }))) as RawJobBill);
    },
    async reportMaterialUse(itemId, consumed) {
      await run(supabase.rpc('pro_report_use', { p_item_id: itemId, p_consumed: consumed }));
    },
    async returnMaterial(itemId) {
      await run(supabase.rpc('pro_return_items', { p_item_id: itemId }));
    },
    async receiveMaterial(itemId, qty) {
      await run(supabase.rpc('pro_receive_item', { p_item_id: itemId, p_qty: qty }));
    },
    async cancelMaterialItem(itemId) {
      await run(supabase.rpc('pro_cancel_item', { p_item_id: itemId }));
    },
    async caseMaterials(caseId) {
      return mapCaseMaterials((await run(supabase.rpc('case_materials', { p_case_id: caseId }))) as RawCaseMaterials | null);
    },
    async suggestedMaterials(jobId) {
      const raw = (await run(supabase.rpc('pro_suggested_materials', { p_job_id: jobId }))) as
        | { part_id: string; name_en: string; name_hi: string; unit: MaterialItem['unit']; qty: number }[]
        | null;
      return (raw ?? []).map<SuggestedMaterial>((m) => ({
        partId: m.part_id,
        nameEn: m.name_en,
        nameHi: m.name_hi,
        unit: m.unit,
        qty: Number(m.qty),
      }));
    },
    async notifications(limit, before) {
      const raw = (await run(supabase.rpc('my_notifications', { p_limit: limit ?? 30, p_before: before ?? null }))) as RawNotification[] | null;
      return (raw ?? []).map<AppNotification>((n) => ({
        id: n.id,
        kind: n.kind,
        params: n.params ?? {},
        createdAt: n.created_at,
        read: n.read,
      }));
    },
    async notificationCounts() {
      const raw = (await run(supabase.rpc('my_notification_counts'))) as RawNotificationCounts;
      const counts: NotificationCounts = {
        unread: Number(raw.unread),
        offers: Number(raw.offers),
        shopOrders: {},
        shopRepairs: {},
      };
      for (const [id, n] of Object.entries(raw.shop_orders ?? {})) counts.shopOrders[id] = Number(n);
      for (const [id, n] of Object.entries(raw.shop_repairs ?? {})) counts.shopRepairs[id] = Number(n);
      return counts;
    },
    async markNotificationsRead(ids) {
      return Number(await run(supabase.rpc('notifications_mark_read', { p_ids: ids ?? null })));
    },
    async registerPushToken(token, platform) {
      await run(supabase.rpc('register_push_token', { p_token: token, p_platform: platform, p_app: 'expert' }));
    },
    async unregisterPushToken(token) {
      await run(supabase.rpc('unregister_push_token', { p_token: token }));
    },
    onNotification(listener) {
      // Row-level security decides which rows this user is sent, so no filter is needed here.
      const channel = supabase
        .channel(`notifications-${createRandomUuid()}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, () => listener())
        .subscribe();
      return () => {
        void supabase.removeChannel(channel);
      };
    },
    async shopRepairs(shopId, open) {
      const raw = (await run(supabase.rpc('shop_repairs', { p_shop_id: shopId, p_open: open ?? true }))) as RawShopRepair[] | null;
      return (raw ?? []).map<ShopRepair>((r) => ({
        orderId: r.order_id,
        status: r.status,
        appliances: r.appliances,
        proName: r.pro_name,
        declaredValuePaise: r.declared_value_paise,
        promisedDays: r.promised_days,
        dueAt: r.due_at,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        stages: r.stages ?? [],
      }));
    },
    async shopAvailability(shopId) {
      const raw = (await run(supabase.rpc('shop_availability', { p_shop_id: shopId }))) as RawShopAvailability;
      return {
        timezone: raw.timezone,
        manualClosed: raw.manual_closed,
        closedUntil: raw.closed_until,
        closedReason: raw.closed_reason,
        schedule: raw.schedule,
        special: raw.special,
        status: {
          open: raw.status.open,
          scheduled: raw.status.scheduled,
          reason: raw.status.reason,
          note: raw.status.note,
          closesAt: raw.status.closes_at,
          nextOpen: raw.status.next_open,
          timezone: raw.status.timezone,
        },
      };
    },
    async setShopAvailability(shopId, change) {
      const data: Record<string, unknown> = {};
      if (change.schedule !== undefined) data.schedule = change.schedule;
      if (change.manualClosed !== undefined) data.manual_closed = change.manualClosed;
      if (change.closedUntil !== undefined) data.closed_until = change.closedUntil;
      if (change.closedReason !== undefined) data.closed_reason = change.closedReason;
      if (change.special !== undefined) data.special = change.special;
      await run(supabase.rpc('shop_set_availability', { p_shop_id: shopId, p_data: data }));
    },
    async shopLedger(shopId) {
      const raw = (await run(supabase.rpc('shop_ledger_summary', { p_shop_id: shopId }))) as RawShopLedger;
      return {
        unsettledPaise: Number(raw.unsettled_paise),
        settledPaise: Number(raw.settled_paise),
        frequency: raw.frequency,
        entries: raw.entries.map<ShopLedgerEntry>((e) => ({
          id: e.id,
          kind: e.kind,
          amountPaise: Number(e.amount_paise),
          createdAt: e.created_at,
          item: e.item,
          settled: e.settled,
        })),
        settlements: raw.settlements.map<ShopSettlement>((x) => ({
          id: x.id,
          amountPaise: Number(x.amount_paise),
          status: x.status,
          reference: x.reference,
          createdAt: x.created_at,
          paidAt: x.paid_at,
        })),
      };
    },
    async shopOrders(shopId, open) {
      const raw = (await run(supabase.rpc('shop_orders', { p_shop_id: shopId, p_open: open ?? true }))) as RawShopOrder[] | null;
      return (raw ?? []).map<ShopOrder>((o) => ({
        orderId: o.order_id,
        status: o.status,
        createdAt: o.created_at,
        reserveUntil: o.reserve_until,
        proName: o.pro_name,
        ownShop: o.own_shop ?? false,
        fulfilment: o.fulfilment ?? 'pickup',
        deliveryArea: o.delivery_area ?? null,
        items: o.items.map((i) => ({
          id: i.id,
          nameEn: i.name_en,
          nameHi: i.name_hi,
          unit: i.unit,
          status: i.status,
          qtyNeeded: Number(i.qty_needed),
          qtyConfirmed: Number(i.qty_confirmed),
          qtyHanded: i.qty_handed == null ? null : Number(i.qty_handed),
          qtyIssued: Number(i.qty_issued),
          qtyConsumed: Number(i.qty_consumed),
          qtyReturnSent: Number(i.qty_return_sent),
          qtyReturnReceived: Number(i.qty_return_received),
          unitPricePaise: i.unit_price_paise,
          extra: i.extra,
          approvalNeeded: i.approval_needed,
          respondBy: i.respond_by ?? null,
        })),
      }));
    },
    async confirmMaterialItem(itemId, qty) {
      await run(supabase.rpc('shop_confirm_item', { p_item_id: itemId, p_qty: qty }));
    },
    async declineMaterialItem(itemId) {
      await run(supabase.rpc('shop_decline_item', { p_item_id: itemId }));
    },
    async markOrderReady(orderId) {
      await run(supabase.rpc('shop_mark_ready', { p_order_id: orderId }));
    },
    async handOverMaterial(itemId, qty) {
      await run(supabase.rpc('shop_hand_over', { p_item_id: itemId, p_qty: qty }));
    },
    async receiveMaterialReturn(itemId, qty, ok) {
      await run(supabase.rpc('shop_receive_return', { p_item_id: itemId, p_qty: qty, p_ok: ok ?? true }));
    },
  };
}
