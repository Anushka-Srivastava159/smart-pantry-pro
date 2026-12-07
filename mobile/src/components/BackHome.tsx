import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { theme } from '../theme';

/** The way back from screens that have no tab of their own. */
export function BackHome() {
  const navigation = useNavigation<NavigationProp<Record<string, undefined>>>();
  return (
    <Pressable style={s.btn} onPress={() => navigation.navigate('Inventory')} hitSlop={8}>
      <Text style={s.text}>‹ Home</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: { alignSelf: 'flex-start', paddingVertical: theme.space(1) },
  text: { fontSize: 16, fontWeight: '600', color: theme.color.accent },
});
