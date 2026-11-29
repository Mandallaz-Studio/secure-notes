import { Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Logo } from '@/components/logo';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useT } from '@/i18n/language-preference';

export default function WelcomeScreen() {
  const t = useT();
  return (
    <Screen
      withoutHeader
      footer={
        <View style={styles.block}>
          <Link href="/onboarding/create" asChild>
            <Button label={t('welcome.create')} variant="primary" />
          </Link>
          <Link href="/onboarding/restore" asChild>
            <Button label={t('welcome.restore')} />
          </Link>
        </View>
      }>
      <View style={styles.hero}>
        <Logo size={56} />
        <View style={styles.block}>
          <ThemedText type="display" accessibilityRole="header">
            Secure Notes
          </ThemedText>
          <ThemedText themeColor="inkMuted">
            {t('welcome.tagline')}
          </ThemedText>
        </View>
      </View>
      <Notice tone="secure" title={t('welcome.secure')}>
        {t('welcome.secure.message')}
      </Notice>
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.two },
  hero: { gap: Spacing.four, paddingTop: Spacing.six },
});
