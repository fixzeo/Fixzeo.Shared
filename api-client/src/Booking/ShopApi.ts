import type { SupabaseClient } from '@supabase/supabase-js';

import {
  BookingError,
  createRandomUuid,
  type AppNotification,
  type BookingClient,
  type CaseMaterials,
  type JobBill,
  type MaterialFulfilment,
  type NotificationCounts,
  type PendingApproval,
  type ShopRepair,
  type ShopLedger,
  type ShopClosedReason,
  type ShopDay,
  type SuggestedMaterial,
  type ShopLedgerEntry,
  type ShopSettlement,
  type MaterialItem,
  type MaterialMatch,
  type MaterialOptionLine,
  type MaterialProduct,
  type LocalMaterialInput,
  type ShopProduct,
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
const PRODUCT_BUCKET = 'shop-products';
const RECEIPT_BUCKET = 'material-receipts';

export interface RawMaterialProduct {
  inventory_id: string;
  name: string;
  brand: string | null;
  model: string | null;
  specs: Record<string, string> | null;
  photo: string | null;
  price_paise: number;
  available_qty: number;
  enough: boolean;
  match: MaterialMatch;
}

export interface RawOptionLine {
  part_id: string;
  qty: number;
  price_paise: number | null;
  available_qty: number;
  enough: boolean;
  inventory_id?: string | null;
  product_name?: string | null;
  brand?: string | null;
  model?: string | null;
  specs?: Record<string, string> | null;
  photo?: string | null;
  match?: MaterialMatch | null;
  products?: RawMaterialProduct[] | null;
}

/** One line of a shop option, with the product the shop would supply for it. */
export function mapOptionLine(l: RawOptionLine): MaterialOptionLine {
  return {
    partId: l.part_id,
    qty: Number(l.qty),
    pricePaise: l.price_paise,
    availableQty: Number(l.available_qty),
    enough: l.enough,
    inventoryId: l.inventory_id ?? null,
    productName: l.product_name ?? null,
    brand: l.brand ?? null,
    model: l.model ?? null,
    specs: l.specs ?? null,
    photo: l.photo ?? null,
    match: l.match ?? null,
    products: (l.products ?? []).map<MaterialProduct>((p) => ({
      inventoryId: p.inventory_id,
      name: p.name,
      brand: p.brand,
      model: p.model,
      specs: p.specs ?? {},
      photo: p.photo,
      pricePaise: Number(p.price_paise),
      availableQty: Number(p.available_qty),
      enough: p.enough,
      match: p.match,
    })),
  };
}

/** The server takes the need as snake_case keys; only what the caller set is sent. */
export function toNeedPayload(i: {
  partId: string;
  qty: number;
  brand?: string;
  model?: string;
  specs?: Record<string, string>;
  note?: string;
  itemId?: string;
}): Record<string, unknown> {
  const out: Record<string, unknown> = { part_id: i.partId, qty: i.qty };
  if (i.brand) out.brand = i.brand;
  if (i.model) out.model = i.model;
  if (i.specs && Object.keys(i.specs).length > 0) out.specs = i.specs;
  if (i.note) out.note = i.note;
  if (i.itemId) out.item_id = i.itemId;
  return out;
}

interface RawShopProduct {
  id: string;
  part_id: string;
  part_name_en: string;
  part_name_hi: string;
  trade: string;
  unit: ShopProduct['unit'];
  name: string;
  brand: string | null;
  model: string | null;
  specs: Record<string, string> | null;
  description: string | null;
  photo_paths: string[] | null;
  price_paise: number;
  stock_qty: number;
  reserved_qty: number;
  is_available: boolean;
  hidden_by_staff: boolean;
}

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
  lines: RawOptionLine[];
  suitable?: boolean;
  needs_confirmation?: boolean;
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
  local_materials_paise?: number;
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
    localMaterialsPaise: Number(r.local_materials_paise ?? 0),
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
  need_brand?: string | null;
  need_model?: string | null;
  need_specs?: Record<string, string> | null;
  need_note?: string | null;
  product_name?: string | null;
  product_brand?: string | null;
  product_model?: string | null;
  product_specs?: Record<string, string> | null;
  product_photo?: string | null;
  blocked?: boolean;
  source?: 'partner' | 'local';
  local_shop_name?: string | null;
  local_shop_area?: string | null;
  local_product?: string | null;
  local_reason?: string | null;
  receipt_path?: string | null;
  receipt_amount_paise?: number | null;
  qty_purchased?: number | null;
  parent_item_id?: string | null;
}

export interface RawCaseMaterials {
  request_id: string;
  status: CaseMaterials['status'];
  origin: CaseMaterials['origin'];
  approved_at: string | null;
  billable_paise: number;
  local_billable_paise?: number;
  unresolved?: number;
  blocked_by_staff?: boolean;
  local_allowed?: boolean;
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
    localBillablePaise: Number(raw.local_billable_paise ?? 0),
    unresolved: Number(raw.unresolved ?? 0),
    blockedByStaff: raw.blocked_by_staff ?? false,
    localAllowed: raw.local_allowed ?? false,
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
      needBrand: i.need_brand ?? null,
      needModel: i.need_model ?? null,
      needSpecs: i.need_specs ?? {},
      needNote: i.need_note ?? null,
      productName: i.product_name ?? null,
      productBrand: i.product_brand ?? null,
      productModel: i.product_model ?? null,
      productSpecs: i.product_specs ?? {},
      productPhoto: i.product_photo ?? null,
      blocked: i.blocked ?? false,
      source: i.source ?? 'partner',
      localShopName: i.local_shop_name ?? null,
      localShopArea: i.local_shop_area ?? null,
      localProduct: i.local_product ?? null,
      localReason: i.local_reason ?? null,
      receiptPath: i.receipt_path ?? null,
      receiptAmountPaise: i.receipt_amount_paise ?? null,
      qtyPurchased: i.qty_purchased == null ? null : Number(i.qty_purchased),
      parentItemId: i.parent_item_id ?? null,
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
    product_name?: string | null;
    brand?: string | null;
    model?: string | null;
    photo?: string | null;
    need_note?: string | null;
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

/** The file type of a photo or receipt the app picked (an image, or a PDF receipt). */
export function receiptExtension(photo: PhotoFile): string {
  if (photo.mimeType === 'application/pdf') return 'pdf';
  return PHOTO_TYPES[photo.mimeType ?? ''] ?? 'jpg';
}

async function uploadFile(supabase: SupabaseClient, bucket: string, path: string, photo: PhotoFile): Promise<void> {
  const type = photo.mimeType === 'application/pdf' || (photo.mimeType && PHOTO_TYPES[photo.mimeType]) ? photo.mimeType : 'image/jpeg';
  let body: ArrayBuffer;
  try {
    body = await (await fetch(photo.uri)).arrayBuffer();
  } catch {
    throw new BookingError('unknown', 'Could not read the file');
  }
  const { error } = await supabase.storage.from(bucket).upload(path, body, { contentType: type, upsert: false });
  if (error) throw new BookingError('unknown', error.message);
}

interface RawPendingApproval {
  case_id?: unknown;
  count?: unknown;
  has_local?: unknown;
}

/** Reads the answer of my_pending_approvals(). An empty or odd answer is an empty list; an entry without a booking or a count is dropped. */
export function mapPendingApprovals(raw: unknown): PendingApproval[] {
  if (!Array.isArray(raw)) return [];
  const out: PendingApproval[] = [];
  for (const e of raw as RawPendingApproval[]) {
    const count = Number(e?.count);
    if (typeof e?.case_id !== 'string' || e.case_id === '' || !Number.isFinite(count) || count < 1) continue;
    out.push({ caseId: e.case_id, count, hasLocal: e.has_local === true });
  }
  return out;
}

/** The in-app inbox, shared by every signed-in app (customer, expert, shop): the server returns only the caller's own rows. */
export type NotificationApi = Pick<BookingClient, 'notifications' | 'notificationCounts' | 'markNotificationsRead' | 'onNotification'>;

export function createNotificationApi(
  supabase: SupabaseClient,
  run: <T>(query: PromiseLike<{ data: T; error: { message: string } | null }>) => Promise<T>,
): NotificationApi {
  return {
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
  };
}

export function createShopApi(
  supabase: SupabaseClient,
  run: <T>(query: PromiseLike<{ data: T; error: { message: string } | null }>) => Promise<T>,
): ShopClient {
  return {
    ...createNotificationApi(supabase, run),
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
          p_items: query.items.map(toNeedPayload),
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
        lines: o.lines.map(mapOptionLine),
        suitable: o.suitable ?? false,
        needsConfirmation: o.needs_confirmation ?? false,
        distanceProM: o.distance_pro_m ?? null,
        recommended: o.recommended ?? false,
        fulfilmentOptions: o.fulfilment_options ?? (o.delivers ? ['pickup', 'delivery'] : ['pickup']),
      }));
    },
    async requestMaterials(jobId, items, origin) {
      return (await run(
        supabase.rpc('pro_request_materials', {
          p_job_id: jobId,
          p_items: items.map(toNeedPayload),
          p_origin: origin ?? 'service',
        }),
      )) as string;
    },
    async chooseMaterialShop(requestId, shopId, itemIds) {
      return (await run(
        supabase.rpc('pro_choose_shop', { p_request_id: requestId, p_shop_id: shopId, p_item_ids: itemIds ?? null }),
      )) as string;
    },
    async proposeMaterialShop(requestId, shopId, itemIds, fulfilment, options) {
      await run(
        supabase.rpc('pro_propose_shop', {
          p_request_id: requestId,
          p_shop_id: shopId,
          p_item_ids: itemIds ?? null,
          p_fulfilment: fulfilment ?? 'pickup',
          p_picks: options?.picks ? options.picks.map((p) => ({ item_id: p.itemId, inventory_id: p.inventoryId })) : null,
          p_confirm: options?.confirm ?? false,
        }),
      );
    },
    async requestMoreMaterial(itemId, qty) {
      return (await run(supabase.rpc('pro_request_more', { p_item_id: itemId, p_qty: qty }))) as string;
    },
    async reportNoMaterialOption(jobId, reason) {
      return (await run(supabase.rpc('pro_no_material_option', { p_job_id: jobId, p_reason: reason }))) as string;
    },
    async reportShopCannotSupply(itemId, shopId, reason) {
      const r = (await run(supabase.rpc('pro_shop_cannot_supply', { p_item_id: itemId, p_shop_id: shopId, p_reason: reason }))) as { local_allowed?: boolean };
      return { localAllowed: r?.local_allowed === true };
    },
    async proposeLocalMaterial(itemId, input: LocalMaterialInput) {
      await run(
        supabase.rpc('pro_propose_local', {
          p_item_id: itemId,
          p_shop_name: input.shopName,
          p_shop_area: input.shopArea ?? null,
          p_product: input.product,
          p_brand: input.brand ?? null,
          p_model: input.model ?? null,
          p_specs: input.specs ?? {},
          p_unit_price_paise: input.unitPricePaise,
          p_reason: input.reason ?? null,
        }),
      );
    },
    async recordLocalPurchase({ caseId, itemId, receipt, receiptAmountPaise, qty }) {
      const path = `${caseId}/${itemId}/${createRandomUuid()}.${receiptExtension(receipt)}`;
      await uploadFile(supabase, RECEIPT_BUCKET, path, receipt);
      await run(
        supabase.rpc('pro_record_local_purchase', {
          p_item_id: itemId,
          p_path: path,
          p_receipt_amount_paise: receiptAmountPaise,
          p_qty: qty ?? null,
        }),
      );
    },
    async materialReceiptUrl(path) {
      const { data, error } = await supabase.storage.from(RECEIPT_BUCKET).createSignedUrl(path, 300);
      return error ? null : data.signedUrl;
    },
    productPhotoUrl(path) {
      return supabase.storage.from(PRODUCT_BUCKET).getPublicUrl(path).data.publicUrl;
    },
    async shopProducts(shopId, query) {
      const raw = (await run(supabase.rpc('shop_products', { p_shop_id: shopId, p_query: query ?? null }))) as RawShopProduct[] | null;
      return (raw ?? []).map<ShopProduct>((p) => ({
        id: p.id,
        partId: p.part_id,
        partNameEn: p.part_name_en,
        partNameHi: p.part_name_hi,
        trade: p.trade,
        unit: p.unit,
        name: p.name,
        brand: p.brand,
        model: p.model,
        specs: p.specs ?? {},
        description: p.description,
        photoPaths: p.photo_paths ?? [],
        pricePaise: Number(p.price_paise),
        stockQty: Number(p.stock_qty),
        reservedQty: Number(p.reserved_qty),
        isAvailable: p.is_available,
        hiddenByStaff: p.hidden_by_staff,
      }));
    },
    async saveShopProduct(shopId, input) {
      return (await run(
        supabase.rpc('shop_save_product', {
          p_shop_id: shopId,
          p_inventory_id: input.id ?? null,
          p_part_id: input.partId,
          p_name: input.name,
          p_brand: input.brand ?? null,
          p_model: input.model ?? null,
          p_specs: input.specs ?? {},
          p_description: input.description ?? null,
          p_price_paise: input.pricePaise,
          p_stock_qty: input.stockQty,
          p_available: input.available ?? true,
        }),
      )) as string;
    },
    async setShopProductPhotos(shopId, productId, keep, add) {
      if (keep.length + add.length > 4) throw new BookingError('invalid_photos');
      const paths = [...keep];
      for (const photo of add) {
        const path = `${shopId}/${createRandomUuid()}.${receiptExtension(photo)}`;
        await uploadFile(supabase, PRODUCT_BUCKET, path, photo);
        paths.push(path);
      }
      await run(supabase.rpc('shop_set_product_photos', { p_shop_id: shopId, p_inventory_id: productId, p_paths: paths }));
    },
    async removeShopProduct(shopId, productId) {
      await run(supabase.rpc('shop_remove_product', { p_shop_id: shopId, p_inventory_id: productId }));
    },
    async shopProductHistory(shopId, productId) {
      const raw = (await run(supabase.rpc('shop_product_history', { p_shop_id: shopId, p_inventory_id: productId }))) as {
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
    async acceptOrder(orderId) {
      await run(supabase.rpc('shop_accept_order', { p_order_id: orderId }));
    },
    async rejectOrder(orderId) {
      await run(supabase.rpc('shop_reject_order', { p_order_id: orderId }));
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
    async registerPushToken(token, platform) {
      await run(supabase.rpc('register_push_token', { p_token: token, p_platform: platform, p_app: 'expert' }));
    },
    async unregisterPushToken(token) {
      await run(supabase.rpc('unregister_push_token', { p_token: token }));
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
          productName: i.product_name ?? null,
          brand: i.brand ?? null,
          model: i.model ?? null,
          photo: i.photo ?? null,
          needNote: i.need_note ?? null,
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
