import { Image } from 'expo-image';
import { View } from 'react-native';

export function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      className="items-center justify-center bg-logo-surface"
      style={{ width: size, height: size, borderRadius: size * 0.31, borderCurve: 'continuous' }}
    >
      <Image
        accessible={false}
        source={require('../../assets/images/jimun-mark.png')}
        style={{ width: '90%', height: '90%' }}
        contentFit="contain"
      />
    </View>
  );
}
