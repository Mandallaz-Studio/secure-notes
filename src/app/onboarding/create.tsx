import { StyleSheet, View } from 'react-native';

import { NewPhraseFlow } from '@/components/new-phrase';
import { Notice } from '@/components/notice';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useT } from '@/i18n/language-preference';
import { useVault } from '@/vault/vault-context';

export default function CreateVaultScreen() {
  const t = useT();
  const { openWithEntropy } = useVault();

  return (
    <NewPhraseFlow
      confirmLabel={t('create.confirm')}
      failure={t('create.failed')}
      // Dès que le coffre est ouvert, cet écran disparaît.
      onConfirmed={openWithEntropy}
      intro={
        <View style={styles.block}>
          <ThemedText type="title" accessibilityRole="header">
            {t('create.title')}
          </ThemedText>
          <ThemedText>
            {t('create.intro')}
          </ThemedText>
          <Notice tone="warning" title={t('phrase.once')}>
            {t('create.once.message')}
          </Notice>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.three },
});
