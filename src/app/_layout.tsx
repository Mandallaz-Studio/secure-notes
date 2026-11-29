import {
  IBMPlexMono_400Regular,
  IBMPlexMono_500Medium,
} from '@expo-google-fonts/ibm-plex-mono';
import {
  IBMPlexSans_400Regular,
  IBMPlexSans_400Regular_Italic,
  IBMPlexSans_500Medium,
  IBMPlexSans_600SemiBold,
  IBMPlexSans_600SemiBold_Italic,
} from '@expo-google-fonts/ibm-plex-sans';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { Colors, FontFiles, Type } from '@/constants/theme';
import { LanguagePreferenceProvider, useT } from '@/i18n/language-preference';
import { NotesProvider } from '@/notes/notes-context';
import { applySavedAppPrivacy } from '@/security/app-privacy';
import { SyncProvider } from '@/sync/sync-context';
import { ThemePreferenceProvider, useThemePreference } from '@/theme/theme-preference';
import { useVault, VaultProvider } from '@/vault/vault-context';

/**
 * Sur le web, l'app ne sert qu'à lire les notes partagées : un navigateur n'a
 * pas de stockage sécurisé où garder un coffre.
 */
const READER_ONLY = Platform.OS === 'web';

export default function RootLayout() {
  // Au montage, l'activité Android existe : avant, le réglage n'aurait aucun
  // effet. L'écran de verrouillage est lui aussi couvert.
  useEffect(applySavedAppPrivacy, []);

  return (
    <LanguagePreferenceProvider>
      <ThemePreferenceProvider>
        <VaultProvider>
          <NotesProvider>
            <SyncProvider>
              <Navigation />
            </SyncProvider>
          </NotesProvider>
        </VaultProvider>
      </ThemePreferenceProvider>
    </LanguagePreferenceProvider>
  );
}

function Navigation() {
  const { scheme } = useThemePreference();
  const t = useT();
  const { status } = useVault();
  // En cas d'échec de chargement, l'app s'affiche avec les polices du système.
  const [fontsLoaded, fontError] = useFonts({
    [FontFiles.sans400]: IBMPlexSans_400Regular,
    [FontFiles.sans400Italic]: IBMPlexSans_400Regular_Italic,
    [FontFiles.sans500]: IBMPlexSans_500Medium,
    [FontFiles.sans600]: IBMPlexSans_600SemiBold,
    [FontFiles.sans600Italic]: IBMPlexSans_600SemiBold_Italic,
    [FontFiles.mono400]: IBMPlexMono_400Regular,
    [FontFiles.mono500]: IBMPlexMono_500Medium,
  });
  const colors = Colors[scheme];
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;

  return (
    <ThemeProvider
      value={{
        ...base,
        colors: {
          ...base.colors,
          primary: colors.accent,
          background: colors.canvas,
          card: colors.canvas,
          text: colors.ink,
          border: colors.border,
          notification: colors.danger,
        },
      }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {/* Tant que l'état du coffre est inconnu, rien n'est affiché. */}
      {status !== 'loading' && (fontsLoaded || fontError) && (
        <Stack
          screenOptions={{
            headerShadowVisible: false,
            headerBackButtonDisplayMode: 'minimal',
            headerTintColor: colors.accent,
            headerStyle: { backgroundColor: colors.canvas },
            headerTitleStyle: { ...Type.headline, color: colors.ink },
            headerLargeTitleStyle: { ...Type.display, color: colors.ink },
            contentStyle: { backgroundColor: colors.canvas },
          }}>
          {/* Les écrans de l'app n'existent que coffre déverrouillé. */}
          <Stack.Protected guard={!READER_ONLY && status === 'unlocked'}>
            <Stack.Screen name="index" options={{ title: t('nav.notes'), headerShown: false }} />
            <Stack.Screen name="note/[id]" options={{ title: '' }} />
            <Stack.Screen name="categories" options={{ title: t('nav.categories') }} />
            <Stack.Screen name="settings" options={{ title: t('nav.settings') }} />
            <Stack.Screen name="private" options={{ title: t('nav.private') }} />
            <Stack.Screen name="recreate" options={{ title: t('nav.recreate') }} />
            <Stack.Screen name="share/[noteId]" options={{ title: t('nav.share') }} />
            <Stack.Screen name="scan" options={{ title: t('nav.scan') }} />
            <Stack.Screen name="receive" options={{ title: t('nav.receive') }} />
            <Stack.Screen name="dev/crypto" options={{ title: t('nav.devCrypto') }} />
            <Stack.Screen name="dev/editor" options={{ title: t('nav.devEditor') }} />
          </Stack.Protected>
          <Stack.Protected guard={!READER_ONLY && status === 'empty'}>
            <Stack.Screen
              name="onboarding/index"
              options={{ title: t('nav.welcome'), headerShown: false }}
            />
            <Stack.Screen name="onboarding/create" options={{ title: t('nav.create') }} />
            <Stack.Screen name="onboarding/restore" options={{ title: t('nav.restore') }} />
          </Stack.Protected>
          <Stack.Protected guard={!READER_ONLY && status === 'locked'}>
            <Stack.Screen name="lock" options={{ headerShown: false }} />
          </Stack.Protected>
          {/* Lecture d'une note partagée : ouverte à tous, quel que soit l'état du coffre. */}
          <Stack.Screen name="s/[id]" options={{ title: t('nav.shared') }} />
        </Stack>
      )}
    </ThemeProvider>
  );
}
