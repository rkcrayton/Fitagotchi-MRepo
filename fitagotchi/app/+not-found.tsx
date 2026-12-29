import { Link, Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import PixelPet from '@/components/pet/pixel/PixelPet';
import { Txt } from '@/components/ui';
import { useTheme } from '@/components/useTheme';
import { Spacing } from '@/constants/theme';

export default function NotFoundScreen() {
  const { colors } = useTheme();

  return (
    <>
      <Stack.Screen options={{ title: 'Oops!' }} />
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <PixelPet speciesId="kit" stage="baby" mood="sad" size={160} animated={false} />
        <Txt variant="title" style={styles.title}>
          Nothing here
        </Txt>
        <Txt variant="body" color="muted" style={styles.body}>
          That screen doesn't exist.
        </Txt>

        <Link href="/" style={styles.link}>
          <Txt variant="subheading" color="accent">
            Back to your pet
          </Txt>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  title: { marginTop: Spacing.lg },
  body: { marginTop: Spacing.xs, textAlign: 'center' },
  link: { marginTop: Spacing.xl, paddingVertical: Spacing.md },
});
