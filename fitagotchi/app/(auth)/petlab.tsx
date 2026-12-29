/**
 * DEV-ONLY visual lab for the pet renderer.
 *
 * Lives in the (auth) group so it isn't behind the login redirect. Renders
 * every species across every stage, mood, activity and accessory so art
 * regressions are obvious at a glance. Safe to delete.
 */

import { ScrollView, StyleSheet, Text, View } from 'react-native';

import PetAvatar from '@/components/pet/PetAvatar';
import PixelPet from '@/components/pet/pixel/PixelPet';
import { SPECIES_LIST } from '@/constants/species';
import { ACCESSORIES } from '@/constants/accessories';
import { EMPTY_OUTFIT, PetActivity, PetMood, PetStage } from '@/types/pet';

const STAGES: PetStage[] = ['egg', 'baby', 'teen', 'adult'];
const MOODS: PetMood[] = ['happy', 'content', 'tired', 'sad', 'weak'];
const ACTIVITIES: PetActivity[] = ['idle', 'sleeping', 'eating', 'celebrating', 'sick'];

export default function PetLab() {
  // Development only — this route renders nothing in a production build.
  if (!__DEV__) return null;

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {/* Pixel prototype, side by side with the vector pet it may replace. */}
      <Text style={styles.h1}>Pixel vs vector (live, animated)</Text>
      <View style={styles.row}>
        <View style={styles.cell}>
          <PixelPet speciesId="pup" stage="adult" mood="happy" activity="idle" size={160} />
          <Text style={styles.caption}>pixel · idle</Text>
        </View>
        <View style={styles.cell}>
          <PetAvatar species="pup" stage="adult" mood="happy" size={160} />
          <Text style={styles.caption}>vector · idle</Text>
        </View>
      </View>

      <Text style={styles.h1}>Pixel · stages</Text>
      <View style={styles.row}>
        {(['egg', 'baby', 'teen', 'adult'] as const).map((stage) => (
          <View key={stage} style={styles.cell}>
            <PixelPet
              speciesId="pup"
              stage={stage}
              mood="happy"
              activity="idle"
              size={120}
              hatchProgress={0.6}
            />
            <Text style={styles.caption}>{stage}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.h1}>Pixel · moods</Text>
      <View style={styles.row}>
        {MOODS.map((mood) => (
          <View key={mood} style={styles.cell}>
            <PixelPet speciesId="pup" stage="adult" mood={mood} activity="idle" size={120} animated={false} />
            <Text style={styles.caption}>{mood}</Text>
          </View>
        ))}
        <View style={styles.cell}>
          <PixelPet speciesId="pup" stage="adult" mood="happy" activity="sleeping" size={120} animated={false} />
          <Text style={styles.caption}>asleep</Text>
        </View>
      </View>

      <Text style={styles.h1}>Pixel · activities</Text>
      <View style={styles.row}>
        {(['idle', 'sleeping', 'eating', 'celebrating', 'sick'] as const).map((activity) => (
          <View key={activity} style={styles.cell}>
            <PixelPet
              speciesId="pup"
              stage="adult"
              mood="happy"
              activity={activity}
              size={120}
            />
            <Text style={styles.caption}>{activity}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.h1}>Pixel · accessories</Text>
      <View style={styles.row}>
        {([
          { hat: 'cap', face: 'none', neck: 'collar' },
          { hat: 'crown', face: 'shades', neck: 'medal' },
          { hat: 'beanie', face: 'goggles', neck: 'scarf' },
          { hat: 'flower', face: 'none', neck: 'none' },
          { hat: 'headband', face: 'none', neck: 'none' },
        ] as const).map((outfit, i) => (
          <View key={i} style={styles.cell}>
            <PixelPet
              speciesId="pup"
              stage="adult"
              mood="happy"
              activity="idle"
              size={120}
              outfit={outfit}
            />
            <Text style={styles.caption}>{Object.values(outfit).filter((v) => v !== 'none').join(' + ')}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.h1}>Pixel · species</Text>
      <View style={styles.row}>
        {SPECIES_LIST.map((s) => (
          <View key={s.id} style={styles.cell}>
            <PixelPet speciesId={s.id} stage="adult" mood="happy" activity="idle" size={120} animated={false} />
            <Text style={styles.caption}>{s.name}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.h1}>Species x Stage</Text>
      {SPECIES_LIST.map((s) => (
        <View key={s.id}>
          <Text style={styles.h2}>{s.name}</Text>
          <View style={styles.row}>
            {STAGES.map((stage) => (
              <View key={stage} style={styles.cell}>
                <PetAvatar
                  species={s.id}
                  stage={stage}
                  mood="happy"
                  size={120}
                  animated={false}
                  hatchProgress={0.8}
                />
                <Text style={styles.caption}>{stage}</Text>
              </View>
            ))}
          </View>
        </View>
      ))}

      <Text style={styles.h1}>Moods (Pup, adult)</Text>
      <View style={styles.row}>
        {MOODS.map((mood) => (
          <View key={mood} style={styles.cell}>
            <PetAvatar species="pup" stage="adult" mood={mood} size={120} animated={false} />
            <Text style={styles.caption}>{mood}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.h1}>Activities (Drake, adult)</Text>
      <View style={styles.row}>
        {ACTIVITIES.map((a) => (
          <View key={a} style={styles.cell}>
            <PetAvatar species="drake" stage="adult" mood="happy" activity={a} size={120} animated={false} />
            <Text style={styles.caption}>{a}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.h1}>Accessories (Kit, adult)</Text>
      <View style={styles.row}>
        {ACCESSORIES.map((a) => (
          <View key={a.id} style={styles.cell}>
            <PetAvatar
              species="kit"
              stage="adult"
              mood="content"
              size={120}
              animated={false}
              outfit={{ ...EMPTY_OUTFIT, [a.slot]: a.id }}
            />
            <Text style={styles.caption}>{a.name}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.h1}>Animated (Axo, teen)</Text>
      <View style={styles.row}>
        <View style={styles.cell}>
          <PetAvatar species="axo" stage="teen" mood="happy" size={200} />
          <Text style={styles.caption}>live</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FDF6E8' },
  content: { padding: 16, paddingBottom: 60 },
  h1: { fontSize: 20, fontWeight: '800', marginTop: 20, marginBottom: 4, color: '#3D3630' },
  h2: { fontSize: 14, fontWeight: '700', marginTop: 10, color: '#857A6C' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cell: { alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 14, padding: 4, margin: 2 },
  caption: { fontSize: 11, color: '#857A6C', marginBottom: 4 },
});
