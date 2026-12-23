import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
} from 'react-native-svg';
import type { CityPrayerKey } from '../../types/prayerTiming.types';

/**
 * Reusable decorative background layer for each prayer timing card.
 * Contains ONLY ornamental borders, Islamic corner flourishes, and a subtle
 * mosque/minaret silhouette — never any static timings or prayer names.
 */
export const IslamicCardDecoration = React.memo(
  ({ dark, idPrefix, active }: { dark: boolean; idPrefix: string; active?: boolean }) => {
  const gradId = `prayerCardBg_${idPrefix}_${dark ? 'd' : 'l'}`;
  const gradient = dark
    ? [active ? '#007858' : '#00382B', active ? '#004432' : '#001C15', '#00100C']
    : active
    ? ['#EFFCF5', '#D6F3E5', '#BDE8D5']
    : ['#FFFFFD', '#FFFEFA', '#FBF7ED'];
  const goldStroke = dark ? '#C4A254' : '#C89F45';
  const innerOpacity = dark ? 0.16 : 0.22;
  const cornerOpacity = dark ? 0.31 : 0.40;
  const silhouetteColor = dark ? '#40B68D' : '#C9A44C';
  const silhouetteOpacity = dark ? 0.14 : 0.12;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 112 152"
        preserveAspectRatio="none"
      >
        <Defs>
          <LinearGradient id={gradId} x1="0" y1="0" x2="0.4" y2="1">
            <Stop offset="0" stopColor={gradient[0]} />
            <Stop offset="0.58" stopColor={gradient[1]} />
            <Stop offset="1" stopColor={gradient[2]} />
          </LinearGradient>
        </Defs>

        {/* Base card fill */}
        <Rect x="0" y="0" width="112" height="152" fill={`url(#${gradId})`} />

        {/* Subtle mosque dome & twin minaret silhouette near the bottom */}
        <G fill={silhouetteColor} opacity={silhouetteOpacity}>
          {/* Left minaret */}
          <Rect x="16" y="101" width="4.5" height="30" />
          <Polygon points="15,101 18.25,91 21.5,101" />
          <Line
            x1="18.25"
            y1="88"
            x2="18.25"
            y2="92"
            stroke={silhouetteColor}
            strokeWidth="1"
          />
          <Rect x="14.5" y="105" width="7.5" height="1.8" />

          {/* Right minaret */}
          <Rect x="91.5" y="101" width="4.5" height="30" />
          <Polygon points="90.5,101 93.75,91 97,101" />
          <Line
            x1="93.75"
            y1="88"
            x2="93.75"
            y2="92"
            stroke={silhouetteColor}
            strokeWidth="1"
          />
          <Rect x="90" y="105" width="7.5" height="1.8" />

          {/* Side small domes */}
          <Path d="M26 122 C26 112 31 108 35 106 C39 108 44 112 44 122 Z" />
          <Path d="M68 122 C68 112 73 108 77 106 C81 108 86 112 86 122 Z" />

          {/* Central grand dome */}
          <Path d="M36 124 C36 105 46 97 56 91 C66 97 76 105 76 124 Z" />
          <Line
            x1="56"
            y1="85"
            x2="56"
            y2="92"
            stroke={silhouetteColor}
            strokeWidth={dark ? 0.8 : 1.2}
          />
          <Circle cx="56" cy="84" r="1.4" />

          {/* Mosque base silhouette */}
          <Rect x="8" y="121" width="96" height="31" />
        </G>

        {/* Soft inner decorative golden frame */}
        <Rect
          x="4.5"
          y="4.5"
          width="103"
          height="143"
          rx="10"
          ry="10"
          fill="none"
          stroke={goldStroke}
          strokeWidth="0.7"
          opacity={innerOpacity}
        />

        {/* Islamic corner flourishes (top-left, top-right, bottom-left, bottom-right) */}
        <G
          fill="none"
          stroke={goldStroke}
          strokeWidth="0.9"
          opacity={cornerOpacity}
        >
          {/* Top-left */}
          <Path d="M4.5 21 C10 21 10 15.5 15.5 15.5 C15.5 10 21 10 21 4.5" />
          <Path d="M8 14 L11 11 L14 8" strokeWidth="0.6" />
          {/* Top-right */}
          <Path d="M107.5 21 C102 21 102 15.5 96.5 15.5 C96.5 10 91 10 91 4.5" />
          <Path d="M104 14 L101 11 L98 8" strokeWidth="0.6" />
          {/* Bottom-left */}
          <Path d="M4.5 131 C10 131 10 136.5 15.5 136.5 C15.5 142 21 142 21 147.5" />
          {/* Bottom-right */}
          <Path d="M107.5 131 C102 131 102 136.5 96.5 136.5 C96.5 142 91 142 91 147.5" />
        </G>

        {/* Subtle top center diamond ornament */}
        <Polygon
          points="56,2.8 58.3,4.5 56,6.2 53.7,4.5"
          fill={goldStroke}
          opacity={cornerOpacity}
        />
      </Svg>
    </View>
  );
});

/**
 * Decorative dark-green Islamic ribbon nameplate with thin golden outline.
 * Renders dynamically behind the prayer's English label text.
 */
export const DecorativeNameplate = React.memo(
  ({ dark, idPrefix }: { dark: boolean; idPrefix: string }) => {
  const gradId = `nameplateBg_${idPrefix}_${dark ? 'd' : 'l'}`;
  const goldOutline = dark ? '#94783B' : '#DFBE6B';

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 100 28"
        preserveAspectRatio="none"
      >
        <Defs>
          <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={dark ? '#0D4A34' : '#0E6B47'} />
            <Stop offset="1" stopColor={dark ? '#06291D' : '#06402A'} />
          </LinearGradient>
        </Defs>
        {/* Pointed Islamic plaque shape */}
        <Path
          d="M7 1.5 H93 L98.5 14 L93 26.5 H7 L1.5 14 Z"
          fill={`url(#${gradId})`}
          stroke={goldOutline}
          strokeWidth={dark ? 1.2 : 0.8}
        />
        {/* Side accent diamonds */}
        <Polygon points="5,14 6.7,12.2 8.4,14 6.7,15.8" fill={goldOutline} opacity={dark ? 0.85 : 0.5} />
        <Polygon points="91.6,14 93.3,12.2 95,14 93.3,15.8" fill={goldOutline} opacity={dark ? 0.85 : 0.5} />
      </Svg>
    </View>
  );
});

/**
 * Prayer-specific custom vector icon matching the required iconography:
 * - subhaSadiq: Cloud with crescent moon
 * - tuluAftab: Sunrise with upward arrow
 * - zawal: Sun (solar noon)
 * - asr: Sun with cloud
 * - maghrib: Sunset with downward arrow
 * - isha: Crescent moon with star
 */
export const PrayerIcon = React.memo(
  ({
    prayerKey,
    dark,
    size = 28,
  }: {
    prayerKey: CityPrayerKey;
    dark: boolean;
    size?: number;
  }) => {
  const gold = dark ? '#E8C56B' : '#B8871E';
  const goldSoft = dark ? '#F5DC93' : '#D5A73B';
  const cloudStroke = dark ? '#DCE5DF' : '#0B5E3D';
  const cloudFill = dark ? '#1B3A2E' : '#F4E9CC';
  const horizonColor = dark ? '#7E9C8E' : '#145C3E';
  const moonFill = dark ? '#F0CE74' : '#C08E22';

  switch (prayerKey) {
    case 'subhaSadiq':
      // Cloud with crescent moon
      return (
        <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <Path
            d="M21.8 6.2a5.8 5.8 0 1 0 4.6 9.3 4.8 4.8 0 0 1-4.6-9.3Z"
            fill={moonFill}
            stroke={gold}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <Path
            d="M8.5 24.5h12.2a4.3 4.3 0 0 0 .5-8.57 6 6 0 0 0-11.4-1.56A4.7 4.7 0 0 0 8.5 24.5Z"
            fill={cloudFill}
            stroke={cloudStroke}
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );

    case 'tuluAftab':
      // Sunrise with upward arrow
      return (
        <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <Path
            d="M16 4.5v6M13.2 7.3L16 4.5l2.8 2.8"
            stroke={gold}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Line
            x1="5"
            y1="23.5"
            x2="27"
            y2="23.5"
            stroke={horizonColor}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <Line
            x1="9"
            y1="27"
            x2="23"
            y2="27"
            stroke={horizonColor}
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.7"
          />
          <Path
            d="M8.5 23.5a7.5 7.5 0 0 1 15 0"
            fill={goldSoft}
            fillOpacity="0.45"
            stroke={gold}
            strokeWidth="1.7"
          />
          <Line
            x1="5.2"
            y1="18.2"
            x2="7.3"
            y2="19.1"
            stroke={gold}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <Line
            x1="26.8"
            y1="18.2"
            x2="24.7"
            y2="19.1"
            stroke={gold}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </Svg>
      );

    case 'zawal':
      // Radiant Sun (solar noon)
      return (
        <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <Circle
            cx="16"
            cy="16"
            r="6.2"
            fill={goldSoft}
            fillOpacity="0.55"
            stroke={gold}
            strokeWidth="1.8"
          />
          <G stroke={gold} strokeWidth="1.8" strokeLinecap="round">
            <Line x1="16" y1="3.8" x2="16" y2="6.6" />
            <Line x1="16" y1="25.4" x2="16" y2="28.2" />
            <Line x1="3.8" y1="16" x2="6.6" y2="16" />
            <Line x1="25.4" y1="16" x2="28.2" y2="16" />
            <Line x1="7.4" y1="7.4" x2="9.4" y2="9.4" />
            <Line x1="22.6" y1="22.6" x2="24.6" y2="24.6" />
            <Line x1="24.6" y1="7.4" x2="22.6" y2="9.4" />
            <Line x1="9.4" y1="22.6" x2="7.4" y2="24.6" />
          </G>
        </Svg>
      );

    case 'asr':
      // Sun with cloud
      return (
        <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <Circle
            cx="20.5"
            cy="12"
            r="5"
            fill={goldSoft}
            fillOpacity="0.5"
            stroke={gold}
            strokeWidth="1.6"
          />
          <G stroke={gold} strokeWidth="1.5" strokeLinecap="round">
            <Line x1="20.5" y1="4" x2="20.5" y2="5.4" />
            <Line x1="28.2" y1="12" x2="26.8" y2="12" />
            <Line x1="26" y1="6.5" x2="24.9" y2="7.6" />
            <Line x1="15" y1="6.5" x2="16.1" y2="7.6" />
          </G>
          <Path
            d="M8 24.8h13a4.2 4.2 0 0 0 .5-8.37 5.8 5.8 0 0 0-11-1.52A4.6 4.6 0 0 0 8 24.8Z"
            fill={cloudFill}
            stroke={cloudStroke}
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );

    case 'maghrib':
      // Sunset with downward arrow
      return (
        <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <Path
            d="M16 4.5v6.2M13.2 8L16 10.8 18.8 8"
            stroke={dark ? '#E8B05A' : '#B66B19'}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Line
            x1="5"
            y1="23.5"
            x2="27"
            y2="23.5"
            stroke={horizonColor}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <Line
            x1="9"
            y1="27"
            x2="23"
            y2="27"
            stroke={horizonColor}
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.7"
          />
          <Path
            d="M8.5 23.5a7.5 7.5 0 0 1 15 0"
            fill={dark ? '#D99443' : '#CE8128'}
            fillOpacity="0.42"
            stroke={dark ? '#E8B05A' : '#B66B19'}
            strokeWidth="1.7"
          />
          <Line
            x1="5.2"
            y1="18.2"
            x2="7.3"
            y2="19.1"
            stroke={dark ? '#E8B05A' : '#B66B19'}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <Line
            x1="26.8"
            y1="18.2"
            x2="24.7"
            y2="19.1"
            stroke={dark ? '#E8B05A' : '#B66B19'}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </Svg>
      );

    case 'isha':
      // Crescent moon with star
      return (
        <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <Path
            d="M22.2 19.6A8.8 8.8 0 0 1 11.4 8.8a8.8 8.8 0 1 0 10.8 10.8Z"
            fill={moonFill}
            fillOpacity="0.88"
            stroke={gold}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <Polygon
            points="21.5,5.5 22.4,8.2 25.2,8.2 22.9,9.8 23.8,12.5 21.5,10.9 19.2,12.5 20.1,9.8 17.8,8.2 20.6,8.2"
            fill={goldSoft}
            stroke={gold}
            strokeWidth="0.6"
            strokeLinejoin="round"
          />
          <Circle cx="26" cy="14.5" r="1.1" fill={goldSoft} opacity="0.9" />
        </Svg>
      );
  }
});
