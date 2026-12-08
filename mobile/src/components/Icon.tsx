import { Image } from 'react-native';
import { PICTURE_ASSETS } from '../pictureAssets';

/** One icon from the app's own flat set (assets/items). */
export function Icon({ name, size = 32 }: { name: string; size?: number }) {
  return <Image source={PICTURE_ASSETS[name] ?? PICTURE_ASSETS.box} style={{ width: size, height: size }} />;
}
