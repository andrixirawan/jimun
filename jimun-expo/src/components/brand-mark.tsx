import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { Brand } from '@/constants/theme';

export function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={[styles.tile, { width: size, height: size, borderRadius: size * 0.27 }]}>
      <Image accessible={false} source={require('../../assets/images/jimun-mark.png')} style={styles.image} contentFit="contain" />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { backgroundColor: Brand.mist, alignItems: 'center', justifyContent: 'center' },
  image: { width: '88%', height: '88%' },
});
