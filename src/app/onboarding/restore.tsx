import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { ScreenCaptureGuard } from '@/components/screen-capture-guard';
import { SecretTextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { t } from '@/i18n';
import { useT } from '@/i18n/language-preference';
import { cryptoReady } from '@/crypto/aead';
import { MnemonicError, splitWords, WORD_COUNT, wordsToEntropy } from '@/crypto/mnemonic';
import { clearClipboardIfContains } from '@/security/secret-clipboard';
import { useVault } from '@/vault/vault-context';

function describe(error: unknown, words: string[]): string {
  if (!(error instanceof MnemonicError)) {
    return t('restore.failed', { cause: String(error) });
  }
  switch (error.reason) {
    case 'word-count':
      return t('restore.wordCount', { expected: WORD_COUNT, count: words.length });
    case 'unknown-word':
      return t('restore.unknownWords', {
        words: error.positions
          .map((position) =>
            t('restore.unknownWord', { position: position + 1, word: words[position] }),
          )
          .join(', '),
      });
    case 'checksum':
      return t('restore.checksum');
  }
}

export default function RestoreVaultScreen() {
  const tr = useT();
  const { openWithEntropy } = useVault();
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const words = splitWords(input);

  const restore = async () => {
    setBusy(true);
    try {
      await cryptoReady();
      const entropy = wordsToEntropy(words);
      // Si la phrase a été collée, elle ne doit pas traîner dans le presse-papiers.
      await clearClipboardIfContains(input);
      await openWithEntropy(entropy);
      entropy.fill(0);
    } catch (cause) {
      setBusy(false);
      setError(describe(cause, words));
    }
  };

  return (
    <Screen>
      <ScreenCaptureGuard />
      <View style={styles.block}>
        <ThemedText type="title" accessibilityRole="header">
          {tr('restore.title')}
        </ThemedText>
        <ThemedText themeColor="inkMuted">
          {tr('restore.intro')}
        </ThemedText>
      </View>
      <View style={styles.block}>
        <SecretTextField
          accessibilityLabel={tr('restore.label')}
          multiline
          value={input}
          invalid={error !== null}
          onChangeText={(text) => {
            setError(null);
            setInput(text);
          }}
          style={styles.input}
        />
        <ThemedText type="caption" themeColor="inkSubtle">
          {tr('restore.counter', { count: words.length, total: WORD_COUNT })}
        </ThemedText>
        {error && <Notice tone="danger">{error}</Notice>}
      </View>
      <Button
        label={tr('note.restore')}
        variant="primary"
        disabled={busy || words.length === 0}
        onPress={restore}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.two },
  input: { minHeight: 140, textAlignVertical: 'top' },
});
