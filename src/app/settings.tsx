import { useRouter } from 'expo-router';
import {
  CloudOff,
  Download,
  EyeOff,
  FlaskConical,
  Fingerprint,
  KeyRound,
  Link as LinkIcon,
  Lock,
  LockKeyhole,
  Monitor,
  Moon,
  PenLine,
  QrCode,
  RefreshCw,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';

import { Button } from '@/components/button';
import { locale } from '@/i18n';
import {
  useLanguagePreference,
  useT,
  type LanguagePreference,
} from '@/i18n/language-preference';
import { confirmDestructive } from '@/components/confirm';
import { ListGroup, ListItem, ListRow } from '@/components/list-group';
import { Notice } from '@/components/notice';
import { ProgressBar } from '@/components/progress-bar';
import { RetirementNotice } from '@/components/retirement-notice';
import { appPrivacySupported, getHideInRecents, setHideInRecents } from '@/security/app-privacy';
import { SegmentedControl, type SegmentedOption } from '@/components/segmented-control';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, NotePalette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatBytes, newImageCache, toStoredImages } from '@/notes/blobs';
import { buildFullExport, fullExportFileName } from '@/notes/full-export';
import { markdownFilesSupported, pickTextFile, shareFile } from '@/notes/markdown-files';
import { createNote, withBody, withTitle } from '@/notes/model';
import { useNotes } from '@/notes/notes-context';
import { submitNote } from '@/notes/pending-notes';
import { contentOfDoc, type RichNode } from '@/notes/rich-text';
import { fileToNote, ImportError } from '@/notes/text-import';
import type { Note } from '@/notes/types';
import { isZip, zipToNotes } from '@/notes/zip-import';
import { useSync } from '@/sync/sync-context';
import { useThemePreference, type ThemePreference } from '@/theme/theme-preference';
import { useVault } from '@/vault/vault-context';

export default function SettingsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const t = useT();
  const { preference, scheme, setPreference } = useThemePreference();
  const language = useLanguagePreference();
  const palette = NotePalette[scheme];

  const themeOptions: SegmentedOption<ThemePreference>[] = [
    { value: 'system', label: t('settings.theme.system'), icon: Monitor },
    { value: 'light', label: t('settings.theme.light'), icon: Sun },
    { value: 'dark', label: t('settings.theme.dark'), icon: Moon },
  ];
  // Chaque langue est nommée dans sa propre langue.
  const languageOptions: SegmentedOption<LanguagePreference>[] = [
    { value: 'system', label: t('settings.language.system'), icon: Monitor },
    { value: 'en', label: 'English' },
    { value: 'fr', label: 'Français' },
  ];

  return (
    <ScrollView
      style={{ backgroundColor: theme.canvas }}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled">
      <View style={styles.inner}>
        <ListGroup title={t('settings.appearance')}>
          <ListItem>
            <SegmentedControl options={themeOptions} value={preference} onChange={setPreference} />
          </ListItem>
        </ListGroup>

        <ListGroup title={t('settings.language')}>
          <ListItem>
            <SegmentedControl
              options={languageOptions}
              value={language.preference}
              onChange={language.setPreference}
            />
          </ListItem>
        </ListGroup>

        <VaultSection />

        <ListGroup
          title={t('settings.private')}
          footer={t('settings.private.footer')}>
          <ListRow
            icon={LockKeyhole}
            label={t('settings.private.open')}
            chevron
            onPress={() => router.push('/private')}
          />
        </ListGroup>

        <SyncSection />

        <StorageSection />

        <ListGroup
          title={t('settings.sharing')}
          footer={t('settings.sharing.footer')}>
          <ListRow
            icon={LinkIcon}
            label={t('settings.sharing.links')}
            chevron
            onPress={() =>
              router.push({ pathname: '/share/[noteId]', params: { noteId: 'all' } })
            }
          />
          <ListRow
            icon={QrCode}
            label={t('nav.receive')}
            chevron
            onPress={() => router.push('/receive')}
          />
        </ListGroup>

        {markdownFilesSupported && <ImportSection />}

        {markdownFilesSupported && <ExportSection />}

        <ListGroup
          title={t('settings.colors')}
          footer={t('settings.colors.footer')}>
          <ListItem>
            <View style={styles.wrap}>
              {Object.entries(palette.text).map(([name, color]) => (
                <ThemedText key={name} type="label" style={{ color }}>
                  {name}
                </ThemedText>
              ))}
            </View>
            <View style={styles.wrap}>
              {Object.entries(palette.highlight).map(([name, color]) => (
                <ThemedText key={name} type="label" style={[styles.highlight, { backgroundColor: color }]}>
                  {name}
                </ThemedText>
              ))}
            </View>
          </ListItem>
        </ListGroup>

        {__DEV__ && (
          <ListGroup title={t('settings.dev')}>
            <ListRow
              icon={FlaskConical}
              label={t('settings.dev.crypto')}
              chevron
              onPress={() => router.push('/dev/crypto')}
            />
            <ListRow
              icon={PenLine}
              label={t('settings.dev.editor')}
              chevron
              onPress={() => router.push('/dev/editor')}
            />
          </ListGroup>
        )}

        <DestroySection />
      </View>
    </ScrollView>
  );
}

function VaultSection() {
  const theme = useTheme();
  const router = useRouter();
  const t = useT();
  const vault = useVault();
  const [error, setError] = useState<string | null>(null);
  const [hideInRecents, setHideState] = useState(getHideInRecents);

  const toggleBiometric = async () => {
    setError(null);
    try {
      await vault.setBiometricEnabled(!vault.biometricEnabled);
    } catch {
      setError(t('settings.vault.biometricFailed'));
    }
  };

  const toggleDeviceLock = async () => {
    setError(null);
    try {
      if (!(await vault.setDeviceLockEnabled(!vault.deviceLockEnabled))) {
        setError(t('settings.vault.lockUnchanged'));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  };

  const toggleHideInRecents = async () => {
    setError(null);
    try {
      await setHideInRecents(!hideInRecents);
      setHideState(!hideInRecents);
    } catch {
      setError(t('settings.vault.hideFailed'));
    }
  };

  const switchProps = (label: string, value: boolean, onToggle: () => Promise<void>) => ({
    accessibilityLabel: label,
    value,
    onValueChange: () => void onToggle(),
    trackColor: { true: theme.accent, false: theme.surfaceSunken },
    thumbColor: value ? theme.onAccent : theme.surface,
    ios_backgroundColor: theme.surfaceSunken,
  });

  return (
    <>
      <ListGroup
        title={t('settings.vault')}
        footer={t('settings.vault.footer', { account: vault.accountId?.slice(0, 8) ?? '' })}>
        {vault.biometricAvailable ? (
          <ListRow
            icon={Fingerprint}
            label={t('settings.vault.biometric')}
            trailing={
              <Switch
                {...switchProps(t('settings.vault.biometric'), vault.biometricEnabled, toggleBiometric)}
              />
            }
          />
        ) : (
          <ListRow
            icon={Fingerprint}
            label={t('settings.vault.biometric')}
            detail={t('settings.vault.biometricUnavailable')}
          />
        )}
        {!vault.biometricEnabled &&
          (vault.deviceLockAvailable || vault.deviceLockEnabled ? (
            <ListRow
              icon={LockKeyhole}
              label={t('settings.vault.deviceLock')}
              detail={t('settings.vault.deviceLock.detail')}
              trailing={
                <Switch
                  {...switchProps(t('settings.vault.deviceLock'), vault.deviceLockEnabled, toggleDeviceLock)}
                />
              }
            />
          ) : (
            <ListRow
              icon={LockKeyhole}
              label={t('settings.vault.deviceLock')}
              detail={t('settings.vault.deviceLockUnavailable')}
            />
          ))}
        {vault.lockable && (
          <ListRow icon={Lock} label={t('settings.vault.lockNow')} tone="accent" onPress={vault.lock} />
        )}
        {appPrivacySupported && (
          <ListRow
            icon={EyeOff}
            label={t('settings.vault.hideInRecents')}
            detail={t('settings.vault.hideInRecents.detail')}
            trailing={
              <Switch
                {...switchProps(t('settings.vault.hideInRecents'), hideInRecents, toggleHideInRecents)}
              />
            }
          />
        )}
        <ListRow
          icon={KeyRound}
          label={t('nav.recreate')}
          detail={t('settings.vault.recreate.detail')}
          chevron
          onPress={() => router.push('/recreate')}
        />
      </ListGroup>
      {error && <Notice tone="danger">{error}</Notice>}
      <RetirementNotice />
    </>
  );
}

function DestroySection() {
  const t = useT();
  const vault = useVault();

  const destroy = async () => {
    const confirmed = await confirmDestructive({
      title: t('vault.destroy.title'),
      message: t('vault.destroy.message'),
      confirmLabel: t('common.delete'),
    });
    if (confirmed) {
      await vault.destroy();
    }
  };

  return (
    <ListGroup>
      <ListRow icon={Trash2} label={t('vault.destroy.action')} tone="danger" onPress={destroy} />
    </ListGroup>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.three, paddingBottom: Spacing.six, alignItems: 'center' },
  inner: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.four },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  highlight: { paddingHorizontal: Spacing.two, borderRadius: Radius.sm, overflow: 'hidden' },
});

function ImportSection() {
  const router = useRouter();
  const t = useT();
  const { store } = useNotes();
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<{
    text: string;
    tone: 'success' | 'warning' | 'danger';
  } | null>(null);

  const importFile = async () => {
    if (!store) return;
    setReport(null);
    try {
      const picked = await pickTextFile();
      if (!picked) return;
      setBusy(true);
      const zip = isZip(picked.bytes) ? zipToNotes(picked.bytes) : null;
      const parsed = zip ? zip.notes : [fileToNote(picked.name, picked.bytes)];
      const now = Date.now();
      // Les images des fichiers deviennent des blobs, comme celles ajoutées dans l'éditeur.
      const cache = newImageCache();
      const toNote = async ({ title, doc }: { title: string; doc: RichNode }, index: number) => {
        const stored = await toStoredImages(doc, store, cache);
        // Une milliseconde d'écart : la liste garde l'ordre de l'archive.
        const at = now - index;
        return withBody(withTitle(createNote(at), title, at), contentOfDoc(stored), at);
      };
      const notes: Note[] = [];
      for (const [index, item] of parsed.entries()) notes.push(await toNote(item, index));
      // Si le coffre s'est verrouillé pendant le choix du fichier, les notes sont
      // enregistrées au prochain déverrouillage et cet écran n'existe plus.
      let saved = true;
      for (const note of notes) saved = (await submitNote(note)) && saved;
      if (!saved) return;
      if (!zip) {
        router.push({ pathname: '/note/[id]', params: { id: notes[0].id } });
        return;
      }
      const skipped = zip.skipped;
      setReport({
        text:
          t('settings.import.done', { count: notes.length }) +
          (skipped.length > 0
            ? ' ' +
              t('settings.import.skipped', {
                count: skipped.length,
                files:
                  skipped
                    .slice(0, 5)
                    .map((file) => `${file.path} (${file.reason})`)
                    .join(', ') + (skipped.length > 5 ? '…' : ''),
              })
            : ''),
        tone: skipped.length > 0 ? 'warning' : 'success',
      });
    } catch (cause) {
      setReport({
        text:
          cause instanceof ImportError
            ? cause.message
            : t('settings.import.failed', { cause: String(cause) }),
        tone: 'danger',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <ListGroup
        title={t('settings.import')}
        footer={t('settings.import.footer')}>
        <ListRow
          icon={Upload}
          label={busy ? t('settings.import.busy') : t('settings.import.action')}
          detail={t('settings.import.detail')}
          tone="accent"
          disabled={!store || busy}
          onPress={importFile}
        />
      </ListGroup>
      {report && <Notice tone={report.tone}>{report.text}</Notice>}
    </>
  );
}

/** Export de tout le coffre, en clair, dans une archive zip. */
function ExportSection() {
  const t = useT();
  const { store } = useNotes();
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<{ text: string; danger: boolean } | null>(null);

  const exportAll = async () => {
    if (!store) return;
    const confirmed = await confirmDestructive({
      title: t('settings.export.confirmTitle'),
      message: t('settings.export.confirmMessage'),
      confirmLabel: t('settings.export.confirm'),
    });
    if (!confirmed) return;
    setReport(null);
    setBusy(true);
    try {
      const now = Date.now();
      const result = await buildFullExport(store, now);
      await shareFile(fullExportFileName(now), result.zip, 'application/zip', 'public.zip-archive');
      setReport({
        text:
          t('settings.export.done', {
            notes: t('count.notes', { count: result.notes }),
            files: t('count.files', { count: result.files }),
          }) +
          (result.missing > 0
            ? ' ' + t('settings.export.missing', { count: result.missing })
            : ''),
        danger: result.missing > 0,
      });
    } catch (cause) {
      setReport({ text: t('settings.export.failed', { cause: String(cause) }), danger: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <ListGroup
        title={t('settings.export')}
        footer={t('settings.export.footer')}>
        <ListRow
          icon={Download}
          label={busy ? t('settings.export.busy') : t('settings.export.action')}
          tone="accent"
          disabled={!store || busy}
          onPress={exportAll}
        />
      </ListGroup>
      {report && (
        <Notice tone={report.danger ? 'warning' : 'success'}>{report.text}</Notice>
      )}
    </>
  );
}

/** Place occupée par les images et les fichiers joints. */
function StorageSection() {
  const t = useT();
  const { store, revision } = useNotes();
  const { config, status } = useSync();
  const [localBytes, setLocalBytes] = useState<number | null>(null);

  useEffect(() => {
    if (!store) return;
    let cancelled = false;
    store.listBlobs().then(
      (blobs) => {
        if (!cancelled) setLocalBytes(blobs.reduce((sum, blob) => sum + blob.size, 0));
      },
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, [store, revision, status.lastSyncAt]);

  const usage = config.enabled ? status.usage : null;
  const ratio = usage && usage.quotaBytes > 0 ? Math.min(1, usage.usedBytes / usage.quotaBytes) : 0;

  return (
    <>
      <ListGroup title={t('settings.storage')}>
        <ListRow
          label={t('settings.storage.device')}
          detail={t('settings.storage.device.detail')}
          value={localBytes === null ? '…' : formatBytes(localBytes)}
        />
        {usage && (
          <ListItem>
            <ProgressBar
              label={t('settings.storage.server')}
              ratio={ratio}
              valueLabel={t('settings.storage.usage', {
                used: formatBytes(usage.usedBytes),
                quota: formatBytes(usage.quotaBytes),
              })}
            />
          </ListItem>
        )}
        {config.enabled && !usage && status.lastSyncAt !== null && !status.blobError && (
          <ListRow
            label={t('settings.storage.server')}
            value={t('settings.storage.unknown')}
            detail={t('settings.storage.outdated')}
          />
        )}
      </ListGroup>
      {config.enabled && status.overQuota > 0 && (
        <Notice tone="warning" title={t('settings.storage.quota')}>
          {t('settings.storage.quota.message', { count: status.overQuota })}
        </Notice>
      )}
      {config.enabled && status.blobError && (
        <Notice tone="danger" title={t('settings.storage.blobError')}>
          {status.blobError}
        </Notice>
      )}
    </>
  );
}

function SyncSection() {
  const t = useT();
  const { config, status, enable, disable, syncNow } = useSync();
  const [url, setUrl] = useState(config.url);
  const [anonKey, setAnonKey] = useState(config.anonKey);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activate = async () => {
    setError(null);
    setBusy(true);
    try {
      await enable(url, anonKey);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  };

  const deactivate = async () => {
    const confirmed = await confirmDestructive({
      title: t('settings.sync.disableTitle'),
      message: t('settings.sync.disableMessage'),
      confirmLabel: t('settings.sync.disableConfirm'),
    });
    if (confirmed) disable();
  };

  if (!config.enabled) {
    return (
      <ListGroup
        title={t('settings.sync')}
        footer={t('settings.sync.footer')}>
        <ListRow
          icon={CloudOff}
          label={t('settings.sync.off')}
          detail={t('settings.sync.off.detail')}
        />
        <ListItem>
          <TextField
            label={t('settings.sync.url')}
            placeholder={t('settings.sync.url.placeholder')}
            hint={t('settings.sync.url.hint')}
            value={url}
            onChangeText={setUrl}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <TextField
            label={t('settings.sync.key')}
            placeholder={t('settings.sync.key.placeholder')}
            value={anonKey}
            onChangeText={setAnonKey}
            autoCapitalize="none"
            autoCorrect={false}
            error={error}
          />
          <Button
            label={busy ? t('settings.sync.connecting') : t('settings.sync.enable')}
            variant="primary"
            disabled={busy || url.trim() === '' || anonKey.trim() === ''}
            onPress={activate}
          />
        </ListItem>
      </ListGroup>
    );
  }

  return (
    <>
      <ListGroup title={t('settings.sync')}>
        <ListRow label={t('settings.sync.instance')} value={config.url.replace(/^https?:\/\//, '')} />
        <ListRow
          label={t('settings.sync.state')}
          value={
            status.state === 'syncing'
              ? t('settings.sync.running')
              : status.lastSyncAt
                ? t('settings.sync.at', {
                    time: new Date(status.lastSyncAt).toLocaleTimeString(locale(), {
                      hour: '2-digit',
                      minute: '2-digit',
                    }),
                  })
                : t('settings.sync.never')
          }
        />
        <ListRow
          icon={RefreshCw}
          label={t('settings.sync.now')}
          tone="accent"
          disabled={status.state === 'syncing' || status.state === 'off'}
          onPress={syncNow}
        />
        <ListRow icon={CloudOff} label={t('settings.sync.disable')} onPress={deactivate} />
      </ListGroup>
      {status.conflicts > 0 && (
        <Notice tone="info" title={t('settings.sync.conflicts', { count: status.conflicts })}>
          {t('settings.sync.conflicts.message', { count: status.conflicts })}
        </Notice>
      )}
      {status.stale > 0 && (
        <Notice tone="warning" title={t('settings.sync.stale', { count: status.stale })}>
          {t('settings.sync.stale.message')}
        </Notice>
      )}
      {status.rejected.length > 0 && (
        <Notice
          tone="warning"
          title={t('settings.sync.rejected', { count: status.rejected.length })}>
          {[
            t('settings.sync.rejected.message', { count: status.rejected.length }),
            ...status.rejected.map((item) =>
              t('settings.sync.rejected.item', { name: item.label, reason: item.reason }),
            ),
          ].join('\n')}
        </Notice>
      )}
      {status.state === 'error' && (
        <Notice tone="danger" title={t('settings.sync.failed')}>
          {status.error}
        </Notice>
      )}
    </>
  );
}
