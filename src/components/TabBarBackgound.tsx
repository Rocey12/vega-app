import {StyleSheet, View} from 'react-native';
import React, {memo} from 'react';
import {useM3Colors} from '../theme/M3PaletteContext';
import {isNetflixDark, NETFLIX_STYLE} from '../theme/netflixStyle';

const TabBarBackgound = memo(() => {
  const colors = useM3Colors();
  const netflixDark = isNetflixDark(colors.background);
  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: netflixDark
            ? NETFLIX_STYLE.tabBarBackground
            : colors.surfaceContainer,
          borderTopColor: netflixDark
            ? 'rgba(255, 255, 255, 0.08)'
            : colors.outlineVariant,
          borderTopWidth: StyleSheet.hairlineWidth,
        },
      ]}
    />
  );
});

export default TabBarBackgound;
