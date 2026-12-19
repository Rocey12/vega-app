import React, {ReactNode} from 'react';
import {View} from 'react-native';
import Surface from './Surface';
import AppText from './Text';
import {isTV} from '../../lib/tv';
import {useM3Colors} from '../../theme/M3PaletteContext';
import {isNetflixDark, NETFLIX_STYLE} from '../../theme/netflixStyle';

interface SettingsSectionProps {
  title: string;
  children: ReactNode;
  headerAction?: ReactNode;
}

const SettingsSection = ({title, children, headerAction}: SettingsSectionProps) => {
  const colors = useM3Colors();
  const netflixDark = isNetflixDark(colors.background);
  return (
  <View className="mb-6">
    <View className="mb-3 flex-row items-center justify-between">
      <AppText role="labelLarge" className="text-m3-on-surface-variant">
        {title}
      </AppText>
      {headerAction}
    </View>
    <Surface
      level="low"
      className={isTV ? undefined : 'overflow-hidden'}
      style={
        netflixDark
          ? {
              backgroundColor: NETFLIX_STYLE.surface,
              borderWidth: 1,
              borderColor: 'rgba(255, 255, 255, 0.08)',
            }
          : undefined
      }>
      {children}
    </Surface>
  </View>
  );
};

export default SettingsSection;
