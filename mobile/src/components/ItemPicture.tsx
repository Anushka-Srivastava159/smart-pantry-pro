import { Image, StyleSheet, View } from 'react-native';
import { categoryIcon } from '../pictures';
import { theme, themed } from '../theme';
import type { Item } from '../types';
import { Icon } from './Icon';

/** The item's own photo when it has one, otherwise its category's picture on a soft tile. */
export function ItemPicture({ item }: { item: Item }) {
  return (
    <View style={s.box}>
      {item.photoUri ? (
        <Image source={{ uri: item.photoUri }} style={s.photo} />
      ) : (
        <Icon name={categoryIcon(item.category)} />
      )}
    </View>
  );
}

/** One of the app's icons on the same soft tile, for rows that are not items. */
export function IconTile({ name }: { name: string }) {
  return (
    <View style={s.box}>
      <Icon name={name} />
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  box: {
    width: 46,
    height: 46,
    borderRadius: theme.radius.md,
    overflow: 'hidden',
    backgroundColor: theme.color.tile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photo: { width: '100%', height: '100%' },
}));
