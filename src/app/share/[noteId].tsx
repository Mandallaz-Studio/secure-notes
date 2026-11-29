import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';

import { Copy, Link2, ScanQrCode, Share2 } from 'lucide-react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Notice } from '@/components/notice';
import { confirmDestructive } from '@/components/confirm';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { locale, t as translate } from '@/i18n';
import { useT } from '@/i18n/language-preference';
import { fromBase64, generateKey, toBase64 } from '@/crypto/aead';
import { newId } from '@/notes/model';
import { useNotes } from '@/notes/notes-context';
import {
  buildSharedNote,
  buildShareLink,
  openShareMeta,
  sealShare,
  sealShareMeta,
  ShareError,
} from '@/share/codec';
import { instanceForLink, SHARE_LINK_BASE, SHARE_SITE } from '@/share/config';
import { splitShareLink } from '@/share/link';
import { setOutgoingLink } from '@/share/outbox';
import { copySensitive } from '@/security/secret-clipboard';
import { QuotaExceededError } from '@/sync/blobs';
import { useSync } from '@/sync/sync-context';
import { SyncError } from '@/sync/supabase';
import { useVault } from '@/vault/vault-context';

/**
 * Liens de partage d'une note (`/share/<id de la note>`), ou de toutes les
 * notes (`/share/all`, depuis les réglages) : création, copie, révocation.
 */

type ShareRow = { id: string; link: string; title: string; noteId: string; createdAt: number };

/** Longueur du titre gardé avec le lien, pour le reconnaître dans la liste. */
const TITLE_LENGTH = 80;

const describe = (cause: unknown) =>
  cause instanceof ShareError || cause instanceof SyncError
    ? cause.message
    : cause instanceof QuotaExceededError
      ? translate('share.quota')
      : translate('share.failed', { cause: String(cause) });

export default function ShareScreen() {
  const { noteId } = useLocalSearchParams<{ noteId: string }>();
  const all = noteId === 'all';
  const theme = useTheme();
  const router = useRouter();
  const t = useT();
  const { keys } = useVault();
  const { store } = useNotes();
  const { remote, config } = useSync();
  const [rows, setRows] = useState<ShareRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const wrapKey = keys?.wrapKey;
  const instance = instanceForLink(config);

  const linkOf = (id: string, key: Uint8Array) => buildShareLink(SHARE_LINK_BASE, id, key, instance);

  useEffect(() => {
    if (!remote || !wrapKey) return;
    let cancelled = false;
    remote.listShares().then(
      (shares) => {
        if (cancelled) return;
        const found: ShareRow[] = [];
        for (const share of shares) {
          // Une ligne illisible avec la clé du compte n'est pas un partage de ce coffre.
          const meta = openShareMeta(share.id, share.meta, wrapKey);
          if (!meta || (!all && meta.noteId !== noteId)) continue;
          found.push({
            id: share.id,
            link: buildShareLink(SHARE_LINK_BASE, share.id, fromBase64(meta.key), instance),
            title: meta.title,
            noteId: meta.noteId,
            createdAt: share.createdAt,
          });
        }
        setRows(found);
      },
      (cause) => {
        if (!cancelled) setError(describe(cause));
      },
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `instance` est recalculé à chaque rendu
  }, [remote, wrapKey, noteId, all]);

  if (!remote || !wrapKey || !store) {
    return (
      <Screen>
        <Stack.Screen options={{ title: t('nav.share') }} />
        <Notice tone="info" title={t('share.syncRequired')}>
          {t('share.syncRequired.message')}
        </Notice>
      </Screen>
    );
  }

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const note = await store.getNote(noteId);
      if (!note) throw new ShareError(t('note.missing'));
      const id = newId();
      const key = generateKey();
      const now = Date.now();
      const ciphertext = sealShare(id, await buildSharedNote(note, store, now), key);
      const title = note.title.slice(0, TITLE_LENGTH);
      const meta = sealShareMeta(id, { noteId: note.id, key: toBase64(key), title }, wrapKey);
      await remote.createShare(id, ciphertext, meta);
      const row = { id, link: linkOf(id, key), title, noteId: note.id, createdAt: now };
      setRows((previous) => [row, ...(previous ?? [])]);
    } catch (cause) {
      setError(describe(cause));
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (row: ShareRow) => {
    const confirmed = await confirmDestructive({
      title: t('share.revokeTitle'),
      message: t('share.revokeMessage'),
      confirmLabel: t('share.revoke'),
    });
    if (!confirmed) return;
    setError(null);
    try {
      await remote.deleteShare(row.id);
      setRows((previous) => (previous ?? []).filter((other) => other.id !== row.id));
    } catch (cause) {
      setError(describe(cause));
    }
  };

  const sendByQr = (row: ShareRow) => {
    const parts = splitShareLink(row.link);
    if (!parts) return;
    // En mémoire seulement : le lien ne passe pas par les paramètres de navigation.
    setOutgoingLink({ ...parts, title: row.title });
    router.push('/scan');
  };

  const copy = async (row: ShareRow) => {
    // Le lien contient la clé de la note.
    await copySensitive(row.link);
    setCopied(row.id);
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: all ? t('settings.sharing.links') : t('nav.share') }} />
      <Notice tone="secure" title={t('share.keyInLink')}>
        {t('share.keyInLink.message')}
      </Notice>
      {SHARE_SITE === '' && (
        <ThemedText type="callout" themeColor="inkMuted">
          {t('share.noSite')}
        </ThemedText>
      )}
      {!all && (
        <Button
          label={busy ? t('share.creating') : t('share.create')}
          icon={Link2}
          variant="primary"
          disabled={busy}
          onPress={() => void create()}
        />
      )}
      {error && <Notice tone="danger">{error}</Notice>}
      {rows === null && !error && <ThemedText themeColor="inkMuted">{t('common.loading')}</ThemedText>}
      {rows?.length === 0 && (
        <EmptyState
          icon={Link2}
          title={all ? t('share.none') : t('share.noneForNote')}
        />
      )}
      {rows?.map((row) => (
        <View
          key={row.id}
          style={[styles.row, { borderColor: theme.border, backgroundColor: theme.surface }]}>
          {all && (
            <ThemedText type="headline" numberOfLines={1}>
              {row.title === '' ? t('common.untitled') : row.title}
            </ThemedText>
          )}
          <ThemedText type="caption" themeColor="inkSubtle">
            {t('share.createdAt', { date: new Date(row.createdAt).toLocaleString(locale()) })}
          </ThemedText>
          <ThemedText
            type="code"
            themeColor="inkMuted"
            numberOfLines={2}
            selectable
            style={[styles.link, { backgroundColor: theme.surfaceSunken }]}>
            {row.link}
          </ThemedText>
          <View style={styles.actions}>
            <Button
              size="sm"
              icon={Copy}
              label={copied === row.id ? t('share.copied') : t('share.copy')}
              onPress={() => void copy(row)}
            />
            <Button
              size="sm"
              variant="ghost"
              icon={Share2}
              label={t('share.send')}
              onPress={() => void Share.share({ message: row.link })}
            />
            <Button
              size="sm"
              variant="ghost"
              icon={ScanQrCode}
              label={t('share.qr')}
              onPress={() => sendByQr(row)}
            />
            <View style={styles.revoke}>
              <Button
                size="sm"
                variant="danger"
                label={t('share.revoke')}
                onPress={() => void revoke(row)}
              />
            </View>
          </View>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderWidth: 1,
    borderRadius: Radius.lg,
  },
  link: { padding: Spacing.two, borderRadius: Radius.sm, overflow: 'hidden' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, alignItems: 'center' },
  revoke: { marginLeft: 'auto' },
});
