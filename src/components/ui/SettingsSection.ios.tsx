import React, {ReactNode} from 'react';
import {StyleSheet, View} from 'react-native';
import {useM3Colors} from '../../theme/M3PaletteContext';
import {isNetflixDark, NETFLIX_STYLE} from '../../theme/netflixStyle';
import AppText from './Text';

interface SettingsSectionProps {
  title: string;
  children: ReactNode;
  headerAction?: ReactNode;
}

const SettingsSection = ({
  title,
  children,
  headerAction,
}: SettingsSectionProps) => {
  const colors = useM3Colors();
  const netflixDark = isNetflixDark(colors.background);

  return (
    <View style={{marginBottom: 26}}>
      <View
        style={{
          marginBottom: 8,
          paddingHorizontal: 14,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
        <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
          {netflixDark ? (
            <View
              style={{
                width: 3,
                height: 14,
                borderRadius: 2,
                backgroundColor: NETFLIX_STYLE.accent,
              }}
            />
          ) : null}
          <AppText
          role="labelMedium"
          style={{
            color: netflixDark ? NETFLIX_STYLE.textMuted : colors.onSurfaceVariant,
            textTransform: 'uppercase',
            letterSpacing: netflixDark ? 1 : 0.5,
            fontWeight: '600',
          }}>
          {title}
          </AppText>
        </View>
        {headerAction}
      </View>
      <View
        style={{
          borderRadius: 12,
          overflow: 'hidden',
          backgroundColor: netflixDark ? NETFLIX_STYLE.surface : colors.surfaceContainerLow,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: netflixDark ? 'rgba(255, 255, 255, 0.08)' : colors.outlineVariant,
        }}>
        {children}
      </View>
    </View>
  );
};

export default SettingsSection;
