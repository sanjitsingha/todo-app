import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useColors } from '@/hooks/useTheme';

/** How strong it is at the very top, above the text, which stays easy to read further down. */
const STRENGTH = 0.4;

/**
 * A glow of the Dooist orange at the top of a page, fading out downward. Goes behind the
 * page's content, against the top of the screen, and fills what it's in, fading out by its bottom.
 */
export function TopGlow() {
  const colors = useColors();
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id="topGlow" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.primary} stopOpacity={STRENGTH} />
          {/* Less than halfway by the middle, so it ends softly rather than at a line. */}
          <Stop offset="0.5" stopColor={colors.primary} stopOpacity={STRENGTH * 0.35} />
          <Stop offset="1" stopColor={colors.primary} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#topGlow)" />
    </Svg>
  );
}
