import { Cloud, CloudOff, RefreshCw, TriangleAlert, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing, type ThemeColor } from '@/constants/theme';
import { locale } from '@/i18n';
import { useT } from '@/i18n/language-preference';
import { useSync } from '@/sync/sync-context';

/** Ligne d'état discrète sous le titre de la liste des notes. */
export function SyncStatus() {
  const { config, status } = useSync();
  const t = useT();

  let icon: LucideIcon;
  let iconColor: ThemeColor = 'inkSubtle';
  let textColor: ThemeColor = 'inkSubtle';
  let text: string;
  if (!config.enabled) {
    icon = CloudOff;
    text = t('syncStatus.offline');
  } else if (status.state === 'syncing') {
    icon = RefreshCw;
    text = t('syncStatus.syncing');
  } else if (status.state === 'error') {
    icon = TriangleAlert;
    iconColor = textColor = 'danger';
    text = t('syncStatus.failed');
  } else if (status.lastSyncAt) {
    const time = new Date(status.lastSyncAt).toLocaleTimeString(locale(), {
      hour: '2-digit',
      minute: '2-digit',
    });
    if (status.rejected.length > 0) {
      icon = TriangleAlert;
      iconColor = textColor = 'warning';
      text = t('syncStatus.partial', { time, count: status.rejected.length });
    } else {
      icon = Cloud;
      iconColor = 'success';
      text = t('syncStatus.syncedAt', { time });
    }
  } else {
    icon = Cloud;
    text = t('settings.sync.never');
  }

  return (
    <View style={styles.row} accessibilityRole="text">
      <Icon icon={icon} size={14} color={iconColor} strokeWidth={2} />
      <ThemedText type="caption" themeColor={textColor}>
        {text}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
});
