import type { Trade } from '@fixzeo/shared';

import type { CatalogService } from './BookingTypes';

/**
 * Suggests catalogue services from a customer's own words ("Describe the problem").
 *
 * This is the first, on-device version of problem triage: it matches the words of the
 * description (English, Hindi and common Hinglish) against each service's name, category,
 * description and code. It only suggests. The expert still confirms the problem on site and
 * prices it on the quote, so a wrong guess costs nothing. An AI model can replace this later
 * behind the same function shape.
 */

export type MatchConfidence = 'high' | 'medium' | 'none';

export interface ProblemMatch {
  /** The trade the description most likely belongs to, or null when nothing matched well. */
  trade: Trade | null;
  confidence: MatchConfidence;
  /** Best services of that trade, best first (at most 3). Never includes inspection visits. */
  suggestions: CatalogService[];
  /**
   * True when the words describe something no fixed-price job can cover (a whole-home power cut):
   * the app should steer to the inspection visit and show the suggestions only as likely causes.
   */
  needsInspection: boolean;
}

/** Canonical word -> the ways customers write it. */
const SYNONYMS: Record<string, readonly string[]> = {
  tap: ['tap', 'taps', 'nal', 'nall', 'tonti', 'faucet', 'नल', 'टोंटी'],
  leak: ['leak', 'leaks', 'leaking', 'leakage', 'drip', 'drips', 'dripping', 'tapak', 'tapakna', 'tapakta', 'seepage', 'seep', 'रिसाव', 'टपक', 'टपकना', 'लीक', 'लीकेज'],
  fan: ['fan', 'fans', 'pankha', 'pankhe', 'पंखा', 'पंखे'],
  light: ['light', 'lights', 'bulb', 'bulbs', 'tubelight', 'tube', 'batti', 'lamp', 'बल्ब', 'लाइट', 'बत्ती', 'ट्यूबलाइट'],
  power: ['power', 'bijli', 'current', 'electricity', 'mcb', 'trip', 'tripping', 'trips', 'short', 'spark', 'sparking', 'बिजली', 'करंट'],
  switch: ['switch', 'switches', 'socket', 'sockets', 'plug', 'switchboard', 'स्विच', 'सॉकेट', 'स्विचबोर्ड'],
  wire: ['wire', 'wires', 'wiring', 'rewiring', 'cable', 'तार', 'वायरिंग', 'केबल'],
  toilet: ['toilet', 'commode', 'flush', 'wc', 'latrine', 'टॉयलेट', 'कमोड', 'फ्लश'],
  block: ['block', 'blocked', 'blockage', 'choke', 'choked', 'jam', 'jammed', 'clog', 'clogged', 'जाम', 'चोक'],
  drain: ['drain', 'drainage', 'nali', 'gutter', 'sewer', 'नाली'],
  geyser: ['geyser', 'heater', 'गीज़र', 'गीजर'],
  pipe: ['pipe', 'pipes', 'पाइप'],
  sink: ['sink', 'basin', 'washbasin', 'सिंक', 'बेसिन'],
  shower: ['shower', 'शावर'],
  door: ['door', 'doors', 'darwaza', 'darwaja', 'gate', 'दरवाज़ा', 'दरवाजा'],
  window: ['window', 'windows', 'khidki', 'खिड़की'],
  lock: ['lock', 'locks', 'taala', 'tala', 'latch', 'chitkani', 'ताला', 'चिटकनी'],
  bed: ['bed', 'palang', 'पलंग', 'बेड'],
  wardrobe: ['wardrobe', 'almirah', 'almari', 'cupboard', 'अलमारी'],
  sofa: ['sofa', 'सोफ़ा', 'सोफा'],
  table: ['table', 'मेज़', 'टेबल'],
  chair: ['chair', 'kursi', 'कुर्सी'],
  assemble: ['assemble', 'assembly', 'assembling', 'flatpack', 'असेंबल'],
  install: ['install', 'installation', 'uninstall', 'uninstallation', 'fitting', 'fit', 'lagana', 'lagwana', 'लगाना', 'लगवाना'],
  ac: ['ac', 'acs', 'aircon', 'conditioner', 'एसी'],
  damp: ['damp', 'dampness', 'seelan', 'moisture', 'सीलन', 'नमी'],
  roof: ['roof', 'chhat', 'terrace', 'छत'],
  wall: ['wall', 'walls', 'deewar', 'diwar', 'दीवार'],
  tank: ['tank', 'tanki', 'टंकी'],
  motor: ['motor', 'pump', 'मोटर', 'पंप'],
  cctv: ['cctv', 'camera', 'कैमरा'],
  tv: ['tv', 'television', 'टीवी'],
  inverter: ['inverter', 'ups', 'battery', 'इन्वर्टर'],
  doorbell: ['doorbell', 'bell', 'ghanti', 'घंटी'],
  curtain: ['curtain', 'curtains', 'parda', 'पर्दा'],
  shelf: ['shelf', 'shelves', 'rack', 'शेल्फ'],
  hinge: ['hinge', 'hinges', 'कब्ज़ा'],
  kitchen: ['kitchen', 'rasoi', 'रसोई', 'किचन'],
  ro: ['ro', 'purifier', 'आरओ'],
  washing: ['washing', 'washer', 'वॉशिंग'],
  // Describing the situation rather than a thing; used by the rules below, never matched to services.
  gone: ['gone', 'chali', 'chli', 'gayi', 'gyi', 'gai', 'gaya', 'gya', 'cut', 'outage', 'गई', 'गया', 'चली', 'कट'],
  off: ['off', 'band', 'bandh', 'bund', 'बंद'],
  whole: ['whole', 'entire', 'puri', 'poori', 'pura', 'poora', 'pure', 'poore', 'sab', 'sb', 'saari', 'sari', 'sare', 'saare', 'पूरी', 'पूरा', 'पूरे', 'सब', 'सारी', 'सारे'],
  working: ['working', 'works', 'chal', 'chalu', 'theek', 'thik', 'sahi', 'fine', 'चल', 'चालू', 'ठीक', 'सही'],
  recharge: ['recharge', 'recharged', 'recharege', 'recharj', 'prepaid', 'balance', 'रिचार्ज'],
  // Generic words: they help a little but never decide the trade on their own.
  broken: ['broken', 'toota', 'tuta', 'kharab', 'dead', 'faulty', 'damaged', 'टूटा', 'खराब'],
  noise: ['noise', 'noisy', 'sound', 'awaaz', 'आवाज़'],
};
const GENERIC = new Set(['broken', 'noise']);
/** Words for putting something in place: installation, fitting, wall mounts, assembly, a water connection. */
const FITTING = new Set(['install', 'assemble', 'mount', 'mounting', 'mounted', 'connection', 'connect']);
/** Situation words: they shape the rules, but no service is chosen because of them. */
const SITUATION = new Set(['gone', 'off', 'whole', 'working', 'recharge']);
const NEGATION = new Set(['nahi', 'nahin', 'nhi', 'na', 'not', 'no', 'never', 'नहीं', 'ना', 'mat']);
/** Things a home's mains supply feeds: two of them dead at once points at the supply, not the thing. */
const POWERED = new Set(['light', 'fan', 'switch', 'tv', 'geyser', 'motor', 'doorbell']);
/** Whole-home power cut: what an electrician checks first, in this order. */
const POWER_CUT_CODES = ['el_short_circuit', 'el_phase_problem', 'el_meter_box'];

const STOP = new Set(['the', 'and', 'not', 'from', 'with', 'is', 'in', 'my', 'of', 'it', 'nahi', 'hai', 'ho', 'raha', 'rahi', 'rha', 'kar', 'ka', 'ki', 'ke', 'में', 'है', 'का', 'की', 'के', 'नहीं', 'रहा', 'रही']);

const LOOKUP = new Map<string, string>();
for (const [canon, words] of Object.entries(SYNONYMS)) {
  for (const w of words) LOOKUP.set(w.normalize('NFC'), canon);
}

function canonical(raw: string): string | undefined {
  return LOOKUP.get(raw) ?? LOOKUP.get(raw.replace(/(es|s)$/, ''));
}

function rawWords(text: string): string[] {
  return text.normalize('NFC').toLowerCase().split(/[^a-z0-9\u0900-\u097F]+/).filter(Boolean);
}

/** Lower-case words (Latin and Devanagari), mapped to their canonical form where one is known. */
export function problemWords(text: string): string[] {
  const out: string[] = [];
  for (const raw of rawWords(text)) {
    if (STOP.has(raw)) continue;
    const canon = canonical(raw);
    if (canon) out.push(canon);
    else if (raw.length >= 3) out.push(raw);
  }
  return out;
}

/**
 * Things the customer says still work ("inverter bhi chal raha", "the fan is fine"): a known thing
 * followed within three words by a "working" word, with no "not" next to it.
 */
export function workingThings(text: string): Set<string> {
  const words = rawWords(text);
  const found = new Set<string>();
  words.forEach((raw, i) => {
    const thing = canonical(raw);
    if (!thing || SITUATION.has(thing) || GENERIC.has(thing)) return;
    for (let j = i + 1; j <= i + 3 && j < words.length; j++) {
      const next = canonical(words[j]!);
      if (next && next !== 'working' && !SITUATION.has(next) && !GENERIC.has(next)) return; // another thing starts
      if (next === 'working') {
        const around = words.slice(Math.max(i + 1, j - 1), j + 3);
        if (!around.some((w) => NEGATION.has(w))) found.add(thing);
        return;
      }
    }
  });
  return found;
}

interface Indexed {
  service: CatalogService;
  strong: Set<string>;
  weak: Set<string>;
}

const cache = new WeakMap<readonly CatalogService[], Indexed[]>();

function index(catalog: readonly CatalogService[]): Indexed[] {
  const hit = cache.get(catalog);
  if (hit) return hit;
  const built = catalog
    .filter((s) => s.jobType !== 'diagnose_and_fix')
    .map((service) => ({
      service,
      strong: new Set(problemWords(`${service.name.en} ${service.name.hi} ${service.code.replace(/_/g, ' ')}`)),
      weak: new Set(
        problemWords(
          `${service.category?.name.en ?? ''} ${service.category?.name.hi ?? ''} ${service.description?.en ?? ''} ${service.description?.hi ?? ''}`,
        ),
      ),
    }));
  cache.set(catalog, built);
  return built;
}

export type Hazard = 'gas' | 'electrical' | 'water';

const FIRE_WORDS = new Set([
  'spark', 'sparks', 'sparking', 'chingari', 'chingaari', 'चिंगारी',
  'smoke', 'smoking', 'dhuan', 'dhuaan', 'dhua', 'धुआं', 'धुआँ',
  'fire', 'aag', 'आग', 'burning', 'burnt', 'burn', 'jal', 'jalne', 'jalna', 'jala', 'jali', 'जलने', 'जला', 'जली',
  'melting', 'melted', 'pighal', 'shock', 'jhatka', 'jhatke', 'झटका', 'करंट',
]);
const SHOCK_VERBS = new Set(['lag', 'laga', 'lagaa', 'lagta', 'lagi', 'लगा', 'लगता', 'लगी']);
const GAS_WORDS = new Set(['gas', 'lpg', 'cylinder', 'गैस', 'सिलेंडर']);
const GAS_SIGNS = new Set(['leak', 'leaking', 'leakage', 'smell', 'smelling', 'badbu', 'gandh', 'बदबू', 'गंध', 'लीक']);
const WATER_WORDS = new Set(['water', 'paani', 'pani', 'पानी']);
const LIVE_PARTS = new Set(['socket', 'sockets', 'switch', 'switchboard', 'board', 'wire', 'wires', 'wiring', 'meter', 'mcb', 'सॉकेट', 'स्विच', 'स्विचबोर्ड', 'बोर्ड', 'तार', 'मीटर']);

/**
 * Words that mean someone could get hurt right now: gas leak, sparks / smoke / burning / shock,
 * or water on live electrics. The app shows what to do first (and the emergency numbers) before
 * any booking. Null when nothing dangerous is described.
 */
export function detectHazard(text: string): Hazard | null {
  const words = new Set(rawWords(text));
  const any = (set: Set<string>) => [...words].some((w) => set.has(w));
  if (any(GAS_WORDS) && any(GAS_SIGNS)) return 'gas';
  if (any(FIRE_WORDS) || ((words.has('current') || words.has('करंट')) && any(SHOCK_VERBS))) return 'electrical';
  if (any(WATER_WORDS) && any(LIVE_PARTS)) return 'water';
  return null;
}

/** Suggest services for a problem description. Needs at least two meaningful words to try. */
export function matchProblem(description: string, catalog: readonly CatalogService[]): ProblemMatch {
  const working = workingThings(description);
  const all = new Set(problemWords(description));
  const none: ProblemMatch = { trade: null, confidence: 'none', suggestions: [], needsInspection: false };

  // Whole-home power cut: supply gone/off, and either "whole house" or two different things dead at once.
  const dead = [...all].filter((w) => POWERED.has(w) && !working.has(w));
  const supplyGone = all.has('gone') || all.has('off');
  if (supplyGone && (all.has('power') || dead.length > 0) && (all.has('whole') || dead.length >= 2)) {
    const causes = POWER_CUT_CODES.flatMap((code) => catalog.filter((s) => s.code === code));
    if (causes.length) return { trade: 'electrical', confidence: 'high', suggestions: causes, needsInspection: true };
  }

  // Things said to work are not the problem; situation words only feed the rule above.
  const words = [...all].filter((w) => !working.has(w) && !SITUATION.has(w));
  if (words.length === 0) return none;

  // Someone who names no fitting job ("TV sound not coming") wants a repair, not the wall-mount, installation
  // or assembly that shares the same word.
  const wantsFitting = [...all].some((w) => FITTING.has(w));
  const scored = index(catalog)
    .map((entry) => {
      let score = 0;
      let specific = 0;
      for (const w of words) {
        const weight = GENERIC.has(w) ? 0.5 : 1;
        if (entry.strong.has(w)) {
          score += 2 * weight;
          if (!GENERIC.has(w)) specific += 1;
        } else if (entry.weak.has(w)) {
          score += weight;
        }
      }
      if (!wantsFitting && [...entry.strong].some((w) => FITTING.has(w))) score -= 1.5;
      return { entry, score, specific };
    })
    .filter((x) => x.specific > 0 && x.score >= 2)
    .sort((a, b) => b.score - a.score || a.entry.service.pricePaise - b.entry.service.pricePaise);

  const best = scored[0];
  if (!best) return none;
  const trade = best.entry.service.trade;
  // Another trade scoring just as well means the words are ambiguous ("door bell": carpentry or electrical).
  const rival = scored.find((x) => x.entry.service.trade !== trade);
  const clearTrade = !rival || rival.score < best.score;
  const inTrade = scored.filter((x) => x.entry.service.trade === trade);
  const runnerUp = inTrade[1];
  const confidence: MatchConfidence =
    clearTrade && best.score >= 4 && (!runnerUp || runnerUp.score < best.score) ? 'high' : clearTrade ? 'medium' : 'none';

  const suggestions = clearTrade ? inTrade.slice(0, 3).map((x) => x.entry.service) : [];
  return {
    trade: clearTrade ? trade : null,
    confidence,
    suggestions,
    // Only work that has to be priced on site matched: the visit is the way in.
    needsInspection: suggestions.length > 0 && suggestions.every((x) => x.jobType === 'after_inspection'),
  };
}
