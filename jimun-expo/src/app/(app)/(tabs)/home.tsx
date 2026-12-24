import { router } from 'expo-router';
import { View } from 'react-native';

import { BlankScreen } from '@/components/blank-screen';
import { SettingsRow } from '@/components/settings-row';

export default function HomeScreen() {
  return (
    <BlankScreen>
      <View className="overflow-hidden rounded-2xl border border-line bg-surface">
        <SettingsRow
          label="Latihan perkalian"
          detail="Perkalian 1 sampai 10"
          icon="calculator-line"
          onPress={() => router.push('/multiplication')}
        />
      </View>
    </BlankScreen>
  );
}
