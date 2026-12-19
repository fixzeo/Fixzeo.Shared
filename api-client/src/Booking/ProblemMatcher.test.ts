import { describe, expect, it } from 'vitest';

import { getDevCatalog } from './DevCatalog';
import { detectHazard, matchProblem, problemWords, workingThings } from './ProblemMatcher';

const catalog = getDevCatalog(2);

describe('problem matcher', () => {
  it('maps Hindi and Hinglish words to the same meaning', () => {
    expect(problemWords('Nal tapak raha hai')).toEqual(['tap', 'leak']);
    expect(problemWords('नल टपक रहा है')).toEqual(['tap', 'leak']);
  });

  it('suggests a dripping tap from plain English', () => {
    const m = matchProblem('The kitchen tap is leaking all night', catalog);
    expect(m.trade).toBe('plumbing');
    expect(m.confidence).toBe('high');
    expect(m.suggestions[0]?.code).toBe('pl_tap_leak');
  });

  it('understands Hinglish', () => {
    const m = matchProblem('pankha nahi chal raha, kharab ho gaya', catalog);
    expect(m.trade).toBe('electrical');
    expect(m.suggestions.map((s) => s.code)).toContain('el_ceiling_fan_dead');
  });

  it('never suggests an inspection visit itself', () => {
    const m = matchProblem('pipe leakage inside the wall, damp patch', catalog);
    expect(m.trade).toBe('plumbing');
    expect(m.suggestions.every((s) => s.jobType !== 'diagnose_and_fix')).toBe(true);
  });

  it('says nothing when the words do not match any service', () => {
    expect(matchProblem('something is wrong at home please help', catalog)).toEqual({
      trade: null,
      confidence: 'none',
      suggestions: [],
      needsInspection: false,
    });
  });

  it('sends a whole-home power cut to an inspection, not to the inverter the customer says works', () => {
    const text = 'meri ghar ki puri light chli gyi hai electricity recharege hai and inverter bhi chal rha but fan lights sb band ho gye';
    expect(workingThings(text)).toEqual(new Set(['inverter']));
    const m = matchProblem(text, catalog);
    expect(m).toMatchObject({ trade: 'electrical', confidence: 'high', needsInspection: true });
    expect(m.suggestions.map((s) => s.code)).toEqual(['el_short_circuit', 'el_phase_problem', 'el_meter_box']);
  });

  it('reads the same power cut in Hindi', () => {
    const m = matchProblem('पूरे घर की बिजली चली गई, इन्वर्टर चल रहा है पर पंखे और लाइट बंद हैं', catalog);
    expect(m.needsInspection).toBe(true);
    expect(m.suggestions[0]?.code).toBe('el_short_circuit');
  });

  it('still treats "not working" as the problem', () => {
    expect(workingThings('pankha nahi chal raha')).toEqual(new Set());
    expect(workingThings('fan chal nahi raha')).toEqual(new Set());
    expect(matchProblem('inverter chal nahi raha, battery dead', catalog).suggestions[0]?.code).toBe('el_inverter_repair');
  });

  it('warns about danger before anything else', () => {
    expect(detectHazard('switchboard se chingari aa rahi hai aur jalne ki smell')).toBe('electrical');
    expect(detectHazard('fan chalate hi current laga')).toBe('electrical');
    expect(detectHazard('kitchen mein gas ki badbu aa rahi hai')).toBe('gas');
    expect(detectHazard('रसोई में गैस लीक हो रही है')).toBe('gas');
    expect(detectHazard('baarish ka paani switchboard tak aa gaya')).toBe('water');
  });

  it('does not warn about ordinary problems', () => {
    expect(detectHazard('kitchen tap leaking')).toBeNull();
    expect(detectHazard('geyser se garam paani nahi aa raha')).toBeNull();
    expect(detectHazard('ceiling fan not working')).toBeNull();
  });

  it('keeps a single dead light a quick fix', () => {
    const m = matchProblem('bedroom ki light band ho gayi, bulb kharab', catalog);
    expect(m.needsInspection).toBe(false);
    expect(m.suggestions.some((s) => s.jobType === 'quick_fix')).toBe(true);
  });

  it('suggests a TV repair for a TV problem, not a wall mount', () => {
    for (const text of ['Tv sounds not coming', 'tv not working', 'tv screen broken']) {
      const m = matchProblem(text, catalog);
      expect(m.trade).toBe('appliances');
      expect(m.suggestions.map((s) => s.code)).toEqual(['ap_tv_fix']);
    }
  });

  it('still suggests an installation when the customer asks for one', () => {
    const m = matchProblem('install ceiling fan', catalog);
    expect(m.suggestions[0]?.code).toBe('el_ceiling_fan_install');
  });

  it('suggests an appliance repair for AC and washing machine problems', () => {
    const ac = matchProblem('AC not cooling', catalog);
    expect(ac.trade).toBe('appliances');
    expect(ac.suggestions.map((s) => s.code)).toContain('ap_ac_fix');
    const wm = matchProblem('washing machine not spinning', catalog);
    expect(wm.trade).toBe('appliances');
    expect(wm.suggestions[0]?.code).toBe('ap_washing_machine_fix');
  });

  it('still suggests the water connection when the customer asks for one', () => {
    const m = matchProblem('install washing machine water connection', catalog);
    expect(m.suggestions[0]?.code).toBe('pl_washing_machine');
  });
});
