import { useMemo } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { SERVICE_SCENES } from './ServiceScenes';
import type { ServiceArtKind } from './ServiceScenes';

export type { ServiceArtKind };

/** Background and hairline for a service picture on a neutral grey card. */
export const NEUTRAL_ART_CARD = { bg: '#F3F2F1', border: '#E6E3E2' } as const;

/** The scenes' soft coral backdrop shades and their neutral grey counterparts. */
const NEUTRAL_BACKDROP: ReadonlyArray<readonly [string, string]> = [
  ['#FCE6E3', '#E9E7E6'],
  ['#F8D6D2', '#DCD9D8'],
  ['#E9BDB8', '#CBC7C5'],
  ['#F8EFED', '#F8F7F6'],
  ['#FBEDEA', '#F1EFEE'],
];

/**
 * Service, trade and banner pictures: original flat vector scenes in one palette, one per rate-card
 * service, mixing three technicians, varied poses and object close-ups. Drawn as SVG, so they stay
 * crisp at any size. `neutral` swaps the coral backdrop for grey, for pictures on grey cards.
 * Regenerate with packages/ui/scripts/generate-service-scenes.py.
 */
export function ServiceArt({ kind, size = 48, neutral = false }: { kind: ServiceArtKind; size?: number; neutral?: boolean }) {
  const xml = useMemo(
    () => (neutral ? NEUTRAL_BACKDROP.reduce<string>((svg, [from, to]) => svg.split(from).join(to), SERVICE_SCENES[kind]) : SERVICE_SCENES[kind]),
    [kind, neutral],
  );
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <SvgXml xml={xml} width={size} height={size} />
    </View>
  );
}
