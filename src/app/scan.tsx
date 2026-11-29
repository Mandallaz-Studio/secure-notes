import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { Stack, useRouter } from 'expo-router';
import { Check, ScanQrCode } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t as translate } from '@/i18n';
import { useT } from '@/i18n/language-preference';
import { defaultInstance, hostOf, sameInstanceUrl } from '@/share/config';
import { HandoffError, parseOffer, sealHandoff, type HandoffOffer } from '@/share/handoff';
import { clearOutgoingLink, peekOutgoingLink } from '@/share/outbox';
import { useSync } from '@/sync/sync-context';
import { SyncError } from '@/sync/supabase';

/**
 * Envoi d'un lien de partage par QR code (`/scan`, depuis l'écran de
 * partage) : scanne le code de réception affiché par l'extension de
 * navigateur ou par une autre app, et y dépose le lien, chiffré pour lui.
 */

type Phase =
  | { name: 'scanning'; hint: string | null }
  | { name: 'sending' }
  | { name: 'sent'; host: string }
  | { name: 'failed'; message: string };

export default function ScanScreen() {
  const theme = useTheme();
  const router = useRouter();
  const t = useT();
  const { remote, config } = useSync();
  const [permission, requestPermission] = useCameraPermissions();
  const [link] = useState(peekOutgoingLink);
  const [phase, setPhase] = useState<Phase>({ name: 'scanning', hint: null });
  const busy = useRef(false);
  const lastRejected = useRef<string | null>(null);

  // Le lien ne reste en mémoire que le temps de cet écran.
  useEffect(() => clearOutgoingLink, []);

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) void requestPermission();
  }, [permission, requestPermission]);

  if (!link) {
    return (
      <Screen>
        <Stack.Screen options={{ title: t('nav.scan') }} />
        <Notice tone="info" title={t('scan.noLink')}>
          {t('scan.noLink.message')}
        </Notice>
      </Screen>
    );
  }

  const send = async (offer: HandoffOffer) => {
    try {
      // Le dépôt se fait avec le compte de synchronisation : il doit être sur
      // l'instance où l'afficheur relèvera.
      const target = offer.instanceUrl ?? defaultInstance()?.url ?? null;
      if (!remote) {
        throw new HandoffError(translate('scan.syncRequired'));
      }
      if (target === null || !sameInstanceUrl(target, config.url)) {
        throw new HandoffError(
          translate('scan.wrongServer', {
            target: target ? hostOf(target) : translate('scan.unknownServer'),
            host: hostOf(config.url),
          }),
        );
      }
      const { channel, payload } = sealHandoff(offer, { id: link.id, fragment: link.fragment });
      await remote.createHandoff(channel, payload);
      setPhase({ name: 'sent', host: hostOf(target) });
    } catch (cause) {
      setPhase({
        name: 'failed',
        message:
          cause instanceof HandoffError || cause instanceof SyncError
            ? cause.message
            : translate('scan.failed', { cause: String(cause) }),
      });
    } finally {
      offer.secret.fill(0);
    }
  };

  const onScanned = (result: BarcodeScanningResult) => {
    if (busy.current || result.data === lastRejected.current) return;
    const offer = parseOffer(result.data);
    if (!offer) {
      lastRejected.current = result.data;
      setPhase({
        name: 'scanning',
        hint: translate('scan.notOurs'),
      });
      return;
    }
    busy.current = true;
    setPhase({ name: 'sending' });
    void send(offer);
  };

  const retry = () => {
    busy.current = false;
    lastRejected.current = null;
    setPhase({ name: 'scanning', hint: null });
  };

  const title = link.title === '' ? t('common.untitled') : link.title;

  return (
    <Screen
      footer={
        phase.name === 'sent' ? (
          <Button label={t('common.done')} variant="primary" onPress={() => router.back()} />
        ) : phase.name === 'failed' ? (
          <Button label={t('scan.again')} variant="primary" icon={ScanQrCode} onPress={retry} />
        ) : undefined
      }>
      <Stack.Screen options={{ title: t('nav.scan') }} />

      {phase.name === 'sent' ? (
        <View style={styles.done}>
          <View style={[styles.badge, { backgroundColor: theme.successSubtle }]}>
            <Icon icon={Check} color="success" size={32} />
          </View>
          <ThemedText type="title" style={styles.center}>
            {t('scan.sent')}
          </ThemedText>
          <ThemedText themeColor="inkMuted" style={styles.center}>
            {t('scan.sent.message', { title })}
          </ThemedText>
        </View>
      ) : (
        <>
          <ThemedText themeColor="inkMuted">
            {t('scan.intro', { title })}
          </ThemedText>

          {permission?.granted ? (
            <View
              style={[styles.viewfinder, { borderColor: theme.border, backgroundColor: theme.surfaceSunken }]}>
              {phase.name === 'scanning' && (
                <CameraView
                  style={StyleSheet.absoluteFill}
                  facing="back"
                  barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  onBarcodeScanned={onScanned}
                />
              )}
              {phase.name === 'sending' && (
                <ThemedText themeColor="inkMuted">{t('scan.sending')}</ThemedText>
              )}
            </View>
          ) : permission && !permission.canAskAgain ? (
            <Notice
              tone="warning"
              title={t('scan.cameraDenied')}
              action={
                <Button
                  size="sm"
                  label={t('scan.openSettings')}
                  onPress={() => void Linking.openSettings()}
                />
              }>
              {t('scan.cameraDenied.message')}
            </Notice>
          ) : (
            <Notice
              tone="info"
              title={t('scan.cameraRequired')}
              action={
                <Button size="sm" label={t('scan.allow')} onPress={() => void requestPermission()} />
              }>
              {t('scan.cameraRequired.message')}
            </Notice>
          )}

          {phase.name === 'scanning' && phase.hint && <Notice tone="warning">{phase.hint}</Notice>}
          {phase.name === 'failed' && (
            <Notice tone="danger" title={t('scan.notSent')}>
              {phase.message}
            </Notice>
          )}

          <Notice tone="secure" title={t('scan.e2e')}>
            {t('scan.e2e.message')}
          </Notice>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  viewfinder: {
    width: '100%',
    aspectRatio: 1,
    maxWidth: 360,
    alignSelf: 'center',
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  done: { alignItems: 'center', gap: Spacing.three, paddingTop: Spacing.five },
  badge: {
    width: 64,
    height: 64,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
});
