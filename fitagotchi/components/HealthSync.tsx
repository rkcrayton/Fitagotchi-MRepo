/**
 * Health app connection card.
 *
 * Three states: not connected, denied, connected. The sync icon spins
 * while a sync is in flight so the card never looks inert.
 */

import { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import FontAwesome from '@expo/vector-icons/FontAwesome';

import { Button, Card, Txt } from '@/components/ui';
import { useTheme } from '@/components/useTheme';
import { Radius, Spacing } from '@/constants/theme';
import { useHealthStore } from '@/store/healthStore';

export default function HealthSync() {
  const { colors } = useTheme();

  const {
    isAvailable,
    isPermissionGranted,
    isPermissionDenied,
    isSyncing,
    lastSyncDate,
    lastSyncCount,
    autoSyncEnabled,
    error,
    requestPermission,
    checkPermission,
    syncWorkouts,
    setAutoSync,
    clearError,
  } = useHealthStore();

  // ---- spinning sync icon ----
  const rotation = useSharedValue(0);
  const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value}deg` }] }));

  useEffect(() => {
    rotation.value = isSyncing
      ? withRepeat(withTiming(360, { duration: 900, easing: Easing.linear }), -1, false)
      : withTiming(0, { duration: 300 });
  }, [isSyncing]);

  useEffect(() => {
    checkPermission();
  }, []);

  // Auto-sync on open, but at most once an hour.
  useEffect(() => {
    if (!isPermissionGranted || !autoSyncEnabled) return;

    if (lastSyncDate) {
      const hoursSinceSync = (Date.now() - new Date(lastSyncDate).getTime()) / 3600000;
      if (hoursSinceSync < 1) return;
    }
    syncWorkouts();
  }, [isPermissionGranted, autoSyncEnabled]);

  const handleConnect = async () => {
    const granted = await requestPermission();
    if (granted) syncWorkouts();
  };

  // ============================================
  // UNAVAILABLE
  // ============================================

  // Nothing to offer on a build without the native health module, so show
  // nothing rather than a Connect button that can't connect. `null` means
  // the check hasn't finished — stay hidden so the card doesn't flash in
  // and straight back out. The card reappears by itself once
  // react-native-health is installed and linked.
  if (isAvailable !== true) return null;

  // ============================================
  // NOT CONNECTED
  // ============================================

  if (!isPermissionGranted) {
    return (
      <Card style={styles.card}>
        <View style={styles.row}>
          <View style={[styles.iconCircle, { backgroundColor: colors.accentSoft }]}>
            <FontAwesome name="heartbeat" size={18} color={colors.accentText} />
          </View>
          <View style={styles.rowText}>
            <Txt variant="subheading">Health app sync</Txt>
            <Txt variant="caption" color="muted">
              {isPermissionDenied
                ? 'Permission denied — enable it in Settings.'
                : 'Import workouts automatically.'}
            </Txt>
          </View>
        </View>

        {!isPermissionDenied && (
          <Button title="Connect" variant="secondary" onPress={handleConnect} style={styles.connect} />
        )}

        {error ? (
          <Pressable onPress={clearError}>
            <Txt variant="caption" style={{ color: colors.accentText }}>
              {error} (tap to dismiss)
            </Txt>
          </Pressable>
        ) : null}
      </Card>
    );
  }

  // ============================================
  // CONNECTED
  // ============================================

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <View style={[styles.iconCircle, { backgroundColor: colors.accentSoft }]}>
          <FontAwesome name="check" size={16} color={colors.accentText} />
        </View>

        <View style={styles.rowText}>
          <Txt variant="subheading">Health app connected</Txt>
          <Txt variant="caption" color="muted">
            {lastSyncDate ? `Synced ${formatLastSync(lastSyncDate)}` : 'Not synced yet'}
            {lastSyncCount > 0 ? ` · ${lastSyncCount} imported` : ''}
          </Txt>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sync now"
          onPress={() => !isSyncing && syncWorkouts()}
          disabled={isSyncing}
          style={[styles.syncButton, { backgroundColor: colors.surfaceAlt }]}
        >
          {isSyncing ? (
            <ActivityIndicator size="small" color={colors.accent} />
          ) : (
            <Animated.View style={spinStyle}>
              <FontAwesome name="refresh" size={16} color={colors.accentText} />
            </Animated.View>
          )}
        </Pressable>
      </View>

      <View style={[styles.settingRow, { borderTopColor: colors.border }]}>
        <View style={styles.rowText}>
          <Txt variant="bodyStrong">Auto-sync</Txt>
          <Txt variant="caption" color="subtle">
            Sync when you open the app
          </Txt>
        </View>
        <Switch
          value={autoSyncEnabled}
          onValueChange={setAutoSync}
          trackColor={{ false: colors.surfaceSunken, true: colors.accent }}
        />
      </View>

      {error ? (
        <Pressable onPress={clearError}>
          <Txt variant="caption" style={{ color: colors.accentText }}>
            {error} (tap to dismiss)
          </Txt>
        </Pressable>
      ) : null}
    </Card>
  );
}

function formatLastSync(isoString: string): string {
  const diffMins = Math.floor((Date.now() - new Date(isoString).getTime()) / 60000);
  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
  return `${Math.floor(diffMins / 1440)}d ago`;
}

const styles = StyleSheet.create({
  card: { gap: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  rowText: { flex: 1, gap: 2 },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncButton: {
    width: 38,
    height: 38,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connect: { marginTop: Spacing.xs },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
  },
});
