import { useMemo } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { NEUTRAL_BACKDROP, SERVICE_SCENES, SERVICE_SCENES_ON_NAVY } from './ServiceScenes';
import type { ServiceArtKind } from './ServiceScenes';

export type { ServiceArtKind };

/** Background and hairline for a service picture on a neutral grey card. */
export const NEUTRAL_ART_CARD = { bg: '#F2F4F8', border: '#E3E8EF' } as const;


/**
 * Service, trade and banner pictures: original flat vector scenes, one per rate-card service, each in
 * its own accent colour, with technicians in navy overalls. Drawn as SVG, so they stay crisp at any size.
 * `neutral` swaps the tinted backdrop for grey, for pictures on grey cards. `onNavy` draws a trade as one
 * bold object, made for a navy circle.
 * Regenerate with Fixzeo.Shared/ui/scripts/generate-service-scenes.py.
 */
export function ServiceArt({
  kind,
  size = 48,
  neutral = false,
  onNavy = false,
}: {
  kind: ServiceArtKind;
  size?: number;
  neutral?: boolean;
  onNavy?: boolean;
}) {
  const xml = useMemo(
    () => {
      const base = (onNavy && SERVICE_SCENES_ON_NAVY[kind]) || SERVICE_SCENES[kind];
      return neutral ? NEUTRAL_BACKDROP.reduce<string>((svg, [from, to]) => svg.split(from).join(to), base) : base;
    },
    [kind, neutral, onNavy],
  );
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <SvgXml xml={xml} width={size} height={size} />
    </View>
  );
}
