import { Fingerprint, LockKeyhole } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { confirmDestructive } from '@/components/confirm';
import { Logo } from '@/components/logo';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useT } from '@/i18n/language-preference';
import { useVault, type UnlockResult } from '@/vault/vault-context';

type Failure = Exclude<UnlockResult, 'ok'>;

export default function LockScreen() {
  const t = useT();
  const { unlock, destroy, restoreWithPhrase, biometricEnabled, keyProblem } = useVault();
  // Clé illisible ou absente au démarrage : on le dit d'emblée, sans attendre un essai.
  const [failure, setFailure] = useState<Failure | null>(keyProblem);
  const [busy, setBusy] = useState(false);

  const tryUnlock = async () => {
    setBusy(true);
    const result = await unlock();
    // En cas de succès, cet écran est remplacé par l'app.
    if (result !== 'ok') {
      setBusy(false);
      setFailure(result);
    }
  };

  const reset = async () => {
    const confirmed = await confirmDestructive({
      title: t('vault.destroy.title'),
      message: t('vault.destroy.message'),
      confirmLabel: t('common.delete'),
    });
    if (confirmed) {
      await destroy();
    }
  };

  return (
    <Screen
      withoutHeader
      footer={
        failure === 'missing' ? (
          // Sans clé, rien à réessayer ; et surtout rien à effacer : la phrase
          // rouvre la base restée sur l'appareil.
          <View style={styles.block}>
            <Button label={t('lock.restore')} variant="primary" onPress={restoreWithPhrase} />
          </View>
        ) : (
          <View style={styles.block}>
            <Button
              label={failure === 'unreadable' ? t('lock.retry') : t('lock.unlock')}
              icon={biometricEnabled ? Fingerprint : LockKeyhole}
              variant="primary"
              disabled={busy}
              onPress={tryUnlock}
            />
            {failure !== null && (
              <Button label={t('lock.reset')} variant="danger" onPress={reset} />
            )}
          </View>
        )
      }>
      <View style={styles.hero}>
        <Logo size={72} />
        <ThemedText type="display" accessibilityRole="header" style={styles.center}>
          {t('lock.title')}
        </ThemedText>
        <ThemedText themeColor="inkMuted" style={styles.center}>
          {t('lock.message')}
        </ThemedText>
      </View>
      {failure === 'cancelled' && (
        <Notice tone="danger" title={t('lock.cancelled')}>
          {biometricEnabled ? t('lock.cancelled.biometric') : t('lock.cancelled.device')}
        </Notice>
      )}
      {failure === 'unreadable' && (
        <Notice tone="warning" title={t('lock.unreadable')}>
          {t('lock.unreadable.message')}
        </Notice>
      )}
      {failure === 'missing' && (
        <Notice tone="danger" title={t('lock.missing')}>
          {t('lock.missing.message')}
        </Notice>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.two },
  hero: { alignItems: 'center', gap: Spacing.three, paddingTop: Spacing.six, paddingHorizontal: Spacing.three },
  center: { textAlign: 'center' },
});
