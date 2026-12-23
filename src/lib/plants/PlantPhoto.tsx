import { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import type { PlantRow } from '@/lib/data/rows';
import { brand } from '@/theme/tokens';
import { Icon } from '@/ui/Icon';

const TRY_AGAIN_MS = 15_000;

/** The plant's photo, or a leaf until there is one. `alt` empty when the name is beside it. */
export function PlantPhoto({
  plant,
  alt,
  ratio,
  corners,
  leaf = 72,
}: {
  plant: PlantRow;
  alt: string;
  ratio: number;
  corners: number;
  /** Size of the leaf shown until there is a photo. */
  leaf?: number;
}) {
  const store = useHousehold();
  const path = plant.main_photo_path;
  const [shown, setShown] = useState<{ path: string; url: string } | null>(null);

  useEffect(() => {
    if (!path) return;
    let timer: ReturnType<typeof setTimeout>;
    let current = true;
    const find = async () => {
      const url = await store.photoUrl(path);
      if (!current) return;
      if (url) setShown({ path, url });
      // Offline, or the phone that took it hasn't sent it yet.
      else timer = setTimeout(() => void find(), TRY_AGAIN_MS);
    };
    void find();
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [store, path]);

  const box = [styles.box, { aspectRatio: ratio, borderRadius: corners }];
  if (path && shown?.path === path)
    return (
      <Image
        source={{ uri: shown.url }}
        {...(alt ? { 'aria-label': alt } : {})}
        style={box}
        resizeMode="cover"
      />
    );
  return (
    <View style={[box, styles.none]}>
      <Icon name="leaf" color={brand.lime} size={leaf} thin />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', overflow: 'hidden' },
  none: { backgroundColor: brand.deepRaised, alignItems: 'center', justifyContent: 'center' },
});
