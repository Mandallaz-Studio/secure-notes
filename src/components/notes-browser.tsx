import { Link, useRouter } from 'expo-router';
import {
  Archive,
  ArchiveRestore,
  ArrowUpDown,
  FileText,
  Lock,
  Search,
  Settings2,
  Tag,
  Trash2,
  X,
} from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { CategoryPicker } from '@/components/category-picker';
import { Chip } from '@/components/chip';
import { confirmDestructive } from '@/components/confirm';
import { EmptyState } from '@/components/empty-state';
import { Fab } from '@/components/fab';
import { IconButton } from '@/components/icon-button';
import { NoteRow } from '@/components/note-row';
import { SegmentedControl } from '@/components/segmented-control';
import { SORT_OPTIONS, SortPicker } from '@/components/sort-picker';
import { SearchField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n/language-preference';
import { deleteNotes, updateNotes } from '@/notes/bulk';
import { formatNoteDate } from '@/notes/format';
import { restored, trashed, withArchived, withCategory } from '@/notes/model';
import { useCategories, useNoteList, useNotes } from '@/notes/notes-context';
import { useNoteSort } from '@/notes/sort-preference';
import type { Note, NoteSummary, NoteView } from '@/notes/types';

function EmptyList({ view, filtered, hidden }: { view: NoteView; filtered: boolean; hidden: boolean }) {
  const t = useT();
  if (filtered) return <EmptyState icon={Search} title={t('browser.noMatch')} />;
  switch (view) {
    case 'active':
      return hidden ? (
        <EmptyState
          icon={Lock}
          title={t('browser.privateEmpty')}
          message={t('browser.privateEmpty.message')}
        />
      ) : (
        <EmptyState
          icon={FileText}
          title={t('browser.empty')}
          message={t('browser.empty.message')}
        />
      );
    case 'archived':
      return <EmptyState icon={Archive} title={t('browser.archivedEmpty')} />;
    case 'trash':
      return <EmptyState icon={Trash2} title={t('browser.trashEmpty')} />;
  }
}

type NotesBrowserProps = {
  /** Notes du dossier privé (`true`) ou toutes les autres. */
  hidden: boolean;
  /** Affiché au-dessus de la recherche. */
  header?: ReactNode;
};

/**
 * Recherche, vues (notes, archives, corbeille), catégories et liste des notes,
 * avec le bouton « Nouvelle note ». Sert à l'accueil et au dossier privé, qui
 * ne voient jamais les notes l'un de l'autre.
 */
export function NotesBrowser({ hidden, header }: NotesBrowserProps) {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const t = useT();
  const { store, error, invalidate } = useNotes();
  const categories = useCategories();
  const [view, setView] = useState<NoteView>('active');
  const [categoryId, setCategoryId] = useState<string | undefined>(undefined);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useNoteSort();
  const [sorting, setSorting] = useState(false);
  const sortOption = SORT_OPTIONS.find((option) => option.value === sort);
  const sortLabel = sortOption ? t(sortOption.label) : '';
  const views: { value: NoteView; label: string }[] = [
    { value: 'active', label: t('browser.view.active') },
    { value: 'archived', label: t('browser.view.archived') },
    { value: 'trash', label: t('browser.view.trash') },
  ];
  const searchPlaceholder: Record<NoteView, string> = {
    active: t('browser.search.active'),
    archived: t('browser.search.archived'),
    trash: t('browser.search.trash'),
  };

  // Une catégorie supprimée entre-temps ne filtre plus rien.
  const activeCategoryId = categories.some((c) => c.id === categoryId) ? categoryId : undefined;
  const notes = useNoteList({ view, sort, categoryId: activeCategoryId, search, hidden });
  const categoryNames = new Map(categories.map((c) => [c.id, c.name]));
  const filtered = search.trim() !== '' || activeCategoryId !== undefined;

  // --- Sélection -----------------------------------------------------------
  /** `null` : hors du mode sélection. */
  const [selection, setSelection] = useState<Set<string> | null>(null);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const selecting = selection !== null;
  // Seules les notes affichées comptent : une recherche ou un filtre peut en masquer.
  const selectedIds = (notes ?? []).filter((note) => selection?.has(note.id)).map((n) => n.id);
  const allSelected = notes !== null && notes.length > 0 && selectedIds.length === notes.length;

  const endSelection = () => {
    setSelection(null);
    setPicking(false);
  };

  const toggle = (id: string) => {
    const next = new Set(selection ?? []);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    // La dernière note désélectionnée fait quitter le mode sélection.
    setSelection(next.size > 0 ? next : null);
  };

  const toggleAll = () => {
    if (allSelected) endSelection();
    else setSelection(new Set((notes ?? []).map((note) => note.id)));
  };

  const changeView = (next: NoteView) => {
    endSelection();
    setView(next);
  };

  // Le bouton retour d'Android quitte d'abord le mode sélection.
  useEffect(() => {
    if (!selecting) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      endSelection();
      return true;
    });
    return () => subscription.remove();
  }, [selecting]);

  /** Applique une action aux notes sélectionnées, puis quitte le mode sélection. */
  const runBulk = async (action: (ids: string[]) => Promise<unknown>) => {
    if (!store || busy || selectedIds.length === 0) return;
    setBusy(true);
    setBulkError(null);
    try {
      await action(selectedIds);
      endSelection();
    } catch (cause) {
      setBulkError(t('browser.bulkFailed', { cause: String(cause) }));
    } finally {
      // Une partie des notes a pu changer même en cas d'échec.
      invalidate();
      setBusy(false);
    }
  };

  const changeAll = (change: (note: Note, now: number) => Note) =>
    runBulk((ids) => updateNotes(store!, ids, change, Date.now()));

  const deleteSelected = async () => {
    const count = selectedIds.length;
    const confirmed = await confirmDestructive({
      title: t('browser.deleteTitle', { count }),
      message: t('browser.deleteMessage', { count }),
      confirmLabel: t('common.delete'),
    });
    if (confirmed) await runBulk((ids) => deleteNotes(store!, ids));
  };

  const emptyTrash = async () => {
    const confirmed = await confirmDestructive({
      title: t('browser.emptyTrashTitle'),
      message: hidden ? t('browser.emptyTrashPrivate') : t('browser.emptyTrashMessage'),
      confirmLabel: t('browser.emptyTrashConfirm'),
    });
    if (confirmed && store) {
      await store.emptyTrash(hidden);
      invalidate();
    }
  };

  const renderNote = ({ item }: { item: NoteSummary }) => (
    <NoteRow
      title={item.title}
      preview={item.preview}
      date={formatNoteDate(item.updatedAt)}
      category={item.categoryId ? categoryNames.get(item.categoryId) : undefined}
      pinned={item.pinned && view !== 'trash'}
      selecting={selecting}
      selected={selection?.has(item.id) ?? false}
      onPress={() =>
        selecting
          ? toggle(item.id)
          : router.push({ pathname: '/note/[id]', params: { id: item.id } })
      }
      onLongPress={() => toggle(item.id)}
    />
  );

  return (
    <View style={styles.container}>
      <View style={styles.inner}>
        {header}
        <View style={styles.controls}>
          <View style={styles.searchRow}>
            <View style={styles.flex}>
              <SearchField
                placeholder={searchPlaceholder[view]}
                value={search}
                onChangeText={setSearch}
                clearButtonMode="never"
              />
            </View>
            <IconButton
              icon={ArrowUpDown}
              label={t('browser.sortLabel', { sort: sortLabel })}
              active={sort !== 'updated-desc'}
              onPress={() => setSorting(true)}
            />
          </View>
          <SegmentedControl options={views} value={view} onChange={changeView} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={styles.chipScroll}>
            <View style={styles.chips}>
              <Chip
                label={t('browser.allCategories')}
                selected={activeCategoryId === undefined}
                onPress={() => setCategoryId(undefined)}
              />
              {categories.map((category) => (
                <Chip
                  key={category.id}
                  label={category.name}
                  selected={activeCategoryId === category.id}
                  onPress={() => setCategoryId(category.id)}
                />
              ))}
              <Link href="/categories" asChild>
                <Chip
                  label={t('categories.manage')}
                  accessibilityLabel={t('categories.manage.label')}
                  icon={Settings2}
                  variant="action"
                />
              </Link>
            </View>
          </ScrollView>
          {view === 'trash' && notes !== null && notes.length > 0 && !selecting && (
            <Button label={t('browser.emptyTrash')} icon={Trash2} variant="danger" onPress={emptyTrash} />
          )}
          {selecting && (
            <View style={[styles.selectionBar, { backgroundColor: theme.accentSubtle }]}>
              <IconButton icon={X} label={t('browser.endSelection')} onPress={endSelection} />
              <ThemedText type="headline" style={styles.flex} accessibilityLiveRegion="polite">
                {t('browser.selected', { count: selectedIds.length })}
              </ThemedText>
              <Button
                size="sm"
                variant="ghost"
                label={allSelected ? t('browser.deselectAll') : t('browser.selectAll')}
                onPress={toggleAll}
              />
            </View>
          )}
          {bulkError && (
            <ThemedText themeColor="danger" type="callout">
              {bulkError}
            </ThemedText>
          )}
        </View>

        {error ? (
          <ThemedText themeColor="danger" style={styles.message}>
            {error}
          </ThemedText>
        ) : (
          <FlatList
            data={notes ?? []}
            keyExtractor={(note) => note.id}
            renderItem={renderNote}
            keyboardShouldPersistTaps="handled"
            style={[styles.list, { borderColor: theme.border }]}
            contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.six + Spacing.four }}
            ListEmptyComponent={
              notes === null ? undefined : (
                <EmptyList view={view} filtered={filtered} hidden={hidden} />
              )
            }
          />
        )}
      </View>

      {selecting && (
        <View
          style={[
            styles.actions,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              paddingBottom: insets.bottom + Spacing.two,
            },
          ]}>
          {view === 'trash' ? (
            <>
              <Button
                size="sm"
                icon={ArchiveRestore}
                label={t('note.restore')}
                disabled={busy}
                onPress={() => void changeAll(restored)}
              />
              <Button
                size="sm"
                variant="danger"
                icon={Trash2}
                label={t('common.delete')}
                disabled={busy}
                onPress={() => void deleteSelected()}
              />
            </>
          ) : (
            <>
              <Button
                size="sm"
                icon={view === 'archived' ? ArchiveRestore : Archive}
                label={view === 'archived' ? t('note.unarchive') : t('note.archive')}
                disabled={busy}
                onPress={() =>
                  void changeAll((note, now) => withArchived(note, view !== 'archived', now))
                }
              />
              <Button
                size="sm"
                icon={Tag}
                label={t('browser.category')}
                disabled={busy}
                onPress={() => setPicking(true)}
              />
              <Button
                size="sm"
                variant="danger"
                icon={Trash2}
                label={t('browser.toTrash')}
                disabled={busy}
                onPress={() => void changeAll(trashed)}
              />
            </>
          )}
        </View>
      )}

      <SortPicker
        visible={sorting}
        value={sort}
        onClose={() => setSorting(false)}
        onPick={(next) => {
          setSorting(false);
          setSort(next);
        }}
      />

      <CategoryPicker
        visible={picking}
        title={t('browser.categoryOf', { count: selectedIds.length })}
        categories={categories}
        onClose={() => setPicking(false)}
        onPick={(categoryId) => {
          setPicking(false);
          void changeAll((note, now) => withCategory(note, categoryId, now));
        }}
      />

      {view === 'active' && store && !selecting && (
        <View style={[styles.fab, { bottom: insets.bottom + Spacing.three }]}>
          <Fab
            label={t('browser.newNote')}
            onPress={() =>
              router.push({
                pathname: '/note/[id]',
                params: {
                  id: 'new',
                  category: activeCategoryId ?? '',
                  ...(hidden ? { hidden: '1' } : {}),
                },
              })
            }
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, width: '100%', alignItems: 'center' },
  inner: { flex: 1, width: '100%', maxWidth: MaxContentWidth },
  controls: { padding: Spacing.three, gap: 12 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  // Sans cela, la rangée défilante s'étire en hauteur.
  chipScroll: { flexGrow: 0 },
  chips: { flexDirection: 'row', gap: Spacing.two },
  list: { borderTopWidth: StyleSheet.hairlineWidth },
  message: { textAlign: 'center', padding: Spacing.four },
  fab: { position: 'absolute', right: Spacing.three },
  flex: { flex: 1 },
  selectionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingRight: Spacing.one,
    borderRadius: Radius.md,
  },
  actions: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    maxWidth: MaxContentWidth,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
