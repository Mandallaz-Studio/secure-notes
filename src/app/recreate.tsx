import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { confirmDestructive } from '@/components/confirm';
import { NewPhraseFlow } from '@/components/new-phrase';
import { Notice } from '@/components/notice';
import { RetirementNotice } from '@/components/retirement-notice';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useT } from '@/i18n/language-preference';
import { missingContent, type CopyReport } from '@/notes/copy-store';
import { useNotes } from '@/notes/notes-context';
import { useSync } from '@/sync/sync-context';
import { useVault } from '@/vault/vault-context';

/**
 * « Recréer le coffre » : pour une phrase perdue (ou exposée) alors que cet
 * appareil a encore accès aux notes. Nouvelle phrase, nouveau coffre, même
 * contenu ; l'ancien coffre est ensuite retiré (voir `vault/retire.ts`).
 */
export default function RecreateVaultScreen() {
  const router = useRouter();
  const t = useT();
  const { recreate } = useVault();
  const { store } = useNotes();
  const { config, status, retirement } = useSync();
  const [step, setStep] = useState<'explain' | 'phrase' | 'done'>('explain');
  const [missing, setMissing] = useState<number | null>(null);
  const [report, setReport] = useState<CopyReport | null>(null);

  useEffect(() => {
    if (!store || step !== 'explain') return;
    let cancelled = false;
    missingContent(store).then(
      (count) => !cancelled && setMissing(count),
      () => !cancelled && setMissing(null),
    );
    return () => {
      cancelled = true;
    };
  }, [store, step, status.lastSyncAt]);

  const unfinished = retirement.state !== 'none' && retirement.state !== 'done';
  const pendingSync = config.enabled && status.state !== 'idle';
  const blocked = unfinished || missing === null || missing > 0;

  if (step === 'phrase') {
    return (
      <NewPhraseFlow
        confirmLabel={t('nav.recreate')}
        failure={t('recreate.failed')}
        onConfirmed={async (entropy) => {
          const copied = await recreate(
            entropy,
            config.enabled ? { url: config.url, anonKey: config.anonKey } : null,
          );
          setReport(copied);
          setStep('done');
        }}
        intro={
          <View style={styles.block}>
            <ThemedText type="title" accessibilityRole="header">
              {t('recreate.phraseTitle')}
            </ThemedText>
            <ThemedText>
              {t('recreate.phraseIntro')}
            </ThemedText>
            <Notice tone="warning" title={t('phrase.once')}>
              {t('recreate.once.message')}
            </Notice>
          </View>
        }
      />
    );
  }

  if (step === 'done' && report) {
    return (
      <Screen footer={<Button label={t('common.done')} variant="primary" onPress={() => router.back()} />}>
        <View style={styles.block}>
          <ThemedText type="title" accessibilityRole="header">
            {t('recreate.doneTitle')}
          </ThemedText>
          <ThemedText>
            {t('recreate.done', {
              notes: t('count.notes', { count: report.notes }),
              categories: t('count.categories', { count: report.categories }),
              blobs: t('count.blobs', { count: report.blobs }),
            })}
          </ThemedText>
          {config.enabled && (
            <Notice tone="info" title={t('recreate.otherDevices')}>
              {t('recreate.otherDevices.message')}
            </Notice>
          )}
        </View>
        <RetirementNotice />
      </Screen>
    );
  }

  const start = async () => {
    const confirmed = await confirmDestructive({
      title: t('recreate.confirmTitle'),
      message: config.enabled ? t('recreate.confirmSync') : t('recreate.confirmLocal'),
      confirmLabel: t('common.continue'),
    });
    if (confirmed) setStep('phrase');
  };

  return (
    <Screen footer={<Button label={t('common.continue')} variant="danger" disabled={blocked} onPress={start} />}>
      <View style={styles.block}>
        <ThemedText type="title" accessibilityRole="header">
          {t('nav.recreate')}
        </ThemedText>
        <ThemedText>
          {t('recreate.intro')}
        </ThemedText>
        {config.enabled ? (
          <>
            <ThemedText>
              {t('recreate.sync')}
            </ThemedText>
            <Notice tone="warning" title={t('recreate.otherStop')}>
              {t('recreate.otherStop.message')}
            </Notice>
          </>
        ) : (
          <ThemedText themeColor="inkMuted">
            {t('recreate.local')}
          </ThemedText>
        )}
        <Notice tone="info" title={t('recreate.advice')}>
          {t('recreate.advice.message')}
        </Notice>
      </View>
      {unfinished && <RetirementNotice />}
      {missing !== null && missing > 0 && (
        <Notice tone="danger" title={t('recreate.missing')}>
          {t('recreate.missing.message', { count: missing })}
        </Notice>
      )}
      {pendingSync && !blocked && (
        <ThemedText themeColor="inkMuted" type="callout">
          {t('recreate.syncing')}
        </ThemedText>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.three },
});
