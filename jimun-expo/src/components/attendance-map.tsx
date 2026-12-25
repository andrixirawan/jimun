import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/app-icon';
import { attendanceMapLayout, type AttendanceSite } from '@/lib/attendance';

const gridStep = 42;

export function AttendanceMap({ site, position }: {
  site?: AttendanceSite;
  position?: Pick<AttendanceSite, 'latitude' | 'longitude'>;
}) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { width, height } = size;
  const { x, y, diameter } = attendanceMapLayout(site, position, width, height);
  const centerX = width / 2;
  const centerY = height / 2;

  return (
    <View
      aria-hidden
      pointerEvents="none"
      onLayout={({ nativeEvent }) => {
        const { width, height } = nativeEvent.layout;
        setSize({ width, height });
      }}
      style={StyleSheet.absoluteFill}
      className="overflow-hidden bg-[#0b1c21]"
    >
      {Array.from({ length: Math.ceil(width / gridStep) }, (_, index) => (
        <View key={index} className="absolute bottom-0 top-0 w-px bg-[#183136]" style={{ left: index * gridStep + width % gridStep / 2 }} />
      ))}
      {Array.from({ length: Math.ceil(height / gridStep) }, (_, index) => (
        <View key={index} className="absolute left-0 right-0 h-px bg-[#183136]" style={{ top: index * gridStep + height % gridStep / 2 }} />
      ))}
      {width > 0 && height > 0 && site && (
        <>
          <View
            className="absolute rounded-full border border-[#71d8b9]/70 bg-[#224b42]/60"
            style={{ width: diameter, height: diameter, left: x - diameter / 2, top: y - diameter / 2 }}
          />
          <View className="absolute left-0 right-0 h-px bg-[#27454b]" style={{ top: centerY }} />
          <View className="absolute top-0 bottom-0 w-px bg-[#27454b]" style={{ left: centerX }} />
          <View className="absolute size-8 items-center justify-center rounded-full border border-[#71d8b9] bg-[#153632]" style={{ left: x - 16, top: y - 16 }}>
            <AppIcon name="map-pin-2-line" size={17} color="#a8f3d9" />
          </View>
          {position && (
            <View
              className="absolute size-11 items-center justify-center rounded-full border border-[#78bfff]/70 bg-[#75caff]/20"
              style={{ left: centerX - 22, top: centerY - 22 }}
            >
              <View className="size-4 rounded-full border-2 border-white bg-[#379dfe]" />
            </View>
          )}
        </>
      )}
    </View>
  );
}
