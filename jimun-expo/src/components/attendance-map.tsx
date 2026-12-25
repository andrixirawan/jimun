import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { AppIcon } from '@/components/ui/app-icon';
import { TapTarget } from '@/components/ui/tap-target';
import type { AttendanceSite } from '@/lib/attendance';
import { attendanceMapLayout, mapTileSize } from '@/lib/attendance-map-layout';

const tileHeaders = process.env.EXPO_OS === 'web' ? undefined : { 'User-Agent': 'JIMUN (+https://app.shendro.cloud)' };

export function AttendanceMap({ site, position, focusOnUser = false, checking = false }: {
  site?: AttendanceSite;
  position?: Pick<AttendanceSite, 'latitude' | 'longitude'>;
  focusOnUser?: boolean;
  checking?: boolean;
}) {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const start = useRef(offset);
  const map = width > 0 && height > 0
    ? attendanceMapLayout(site, position, width, height, offset, focusOnUser)
    : undefined;
  const pan = usePanGesture({
    enabled: !checking,
    runOnJS: true,
    onActivate: () => { start.current = map?.offset ?? offset; },
    onUpdate: ({ translationX, translationY }) => {
      setOffset({ x: start.current.x + translationX, y: start.current.y + translationY });
    },
  });

  return (
    <View
      onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
      style={StyleSheet.absoluteFill}
      className="overflow-hidden bg-[#0b1c21]"
    >
      <GestureDetector gesture={pan}>
        <View aria-hidden style={StyleSheet.absoluteFill}>
          {map?.tiles.map(({ key, path, left, top }) => (
            <Image
              key={key}
              source={{ uri: `https://tile.openstreetmap.org/${path}`, headers: tileHeaders }}
              cachePolicy="memory-disk"
              style={{ position: 'absolute', left, top, width: mapTileSize, height: mapTileSize }}
            />
          ))}
          {map && site && (
            <>
              <View className="absolute rounded-full border-2 border-[#128768] bg-[#29a782]/25"
                style={{ width: map.diameter, height: map.diameter, left: map.site.x - map.diameter / 2, top: map.site.y - map.diameter / 2 }} />
              <View className="absolute size-8 items-center justify-center rounded-full border border-white bg-[#153632]"
                style={{ left: map.site.x - 16, top: map.site.y - 16 }}>
                <AppIcon name="map-pin-2-line" size={17} color="#a8f3d9" />
              </View>
            </>
          )}
          {map?.position && (
            <View className="absolute size-4" style={{ left: map.position.x - 8, top: map.position.y - 8 }}>
              {focusOnUser && !checking && <PositionPulse />}
              <View className="absolute inset-0 rounded-full border-2 border-white bg-[#1574df]" />
            </View>
          )}
        </View>
      </GestureDetector>
      {map && (
        <TapTarget
          accessibilityLabel="Lisensi peta OpenStreetMap"
          hitSlop={8}
          onPress={() => void Linking.openURL('https://www.openstreetmap.org/copyright').catch(() => undefined)}
          className="absolute bottom-2 right-2 rounded-md bg-white px-2 py-1"
        >
          <Text className="text-xs text-[#1d2939]">© OpenStreetMap contributors</Text>
        </TapTarget>
      )}
    </View>
  );
}

function PositionPulse() {
  const phase = useSharedValue(0);
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    if (!reducedMotion) phase.set(withRepeat(withTiming(1, { duration: 900 }), 3, false));
  }, [phase, reducedMotion]);
  const style = useAnimatedStyle(() => ({
    opacity: (1 - phase.get()) * 0.65,
    transform: [{ scale: 1 + phase.get() * 2.5 }],
  }));

  return reducedMotion ? null : <Animated.View className="absolute inset-0 rounded-full bg-[#1574df]" style={style} />;
}
