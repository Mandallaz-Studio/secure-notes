import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Plus, Tag, Trash2 } from 'lucide-react-native';

import { Button } from '@/components/button';
import { confirmDestructive } from '@/components/confirm';
import { EmptyState } from '@/components/empty-state';
import { IconButton } from '@/components/icon-button';
import { ListGroup, ListItem } from '@/components/list-group';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { Icon } from '@/components/icon';
import { Sizes, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n/language-preference';
import { createCategory, foldText, renamed } from '@/notes/model';
import { useCategories, useNotes } from '@/notes/notes-context';
import type { Category } from '@/notes/types';

/** Horodatage d'une modification, pris au moment de l'action de l'utilisateur. */
const now = () => Date.now();

export default function CategoriesScreen() {
  const t = useT();
  const { store, invalidate } = useNotes();
  const categories = useCategories();
  const [newName, setNewName] = useState('');

  const nameTaken = (name: string, exceptId?: string) =>
    categories.some((c) => c.id !== exceptId && foldText(c.name) === foldText(name.trim()));

  const add = async () => {
    if (!store || newName.trim() === '' || nameTaken(newName)) return;
    await store.saveCategory(createCategory(newName, now()));
    setNewName('');
    invalidate();
  };

  const rename = async (category: Category, name: string) => {
    if (!store || name.trim() === '' || name.trim() === category.name || nameTaken(name, category.id)) {
      return;
    }
    await store.saveCategory(renamed(category, name, now()));
    invalidate();
  };

  const remove = async (category: Category) => {
    const confirmed = await confirmDestructive({
      title: t('categories.deleteTitle', { name: category.name }),
      message: t('categories.deleteMessage'),
      confirmLabel: t('common.delete'),
    });
    if (confirmed && store) {
      await store.deleteCategory(category.id, now());
      invalidate();
    }
  };

  return (
    <Screen>
      <ListGroup title={t('categories.new')}>
        <ListItem>
          <View style={styles.row}>
            <View style={styles.flex}>
              <TextField
                accessibilityLabel={t('categories.new.label')}
                placeholder={t('categories.new.placeholder')}
                value={newName}
                error={nameTaken(newName) ? t('categories.exists') : undefined}
                onChangeText={setNewName}
                onSubmitEditing={add}
                returnKeyType="done"
              />
            </View>
            <Button
              label={t('categories.add')}
              icon={Plus}
              variant="primary"
              disabled={newName.trim() === '' || nameTaken(newName)}
              onPress={add}
            />
          </View>
        </ListItem>
      </ListGroup>

      {categories.length === 0 ? (
        <EmptyState
          icon={Tag}
          title={t('categories.empty')}
          message={t('categories.empty.message')}
        />
      ) : (
        <ListGroup title={t('nav.categories')} footer={t('categories.footer')}>
          {categories.map((category) => (
            <CategoryRow
              key={category.id}
              category={category}
              onRename={(name) => rename(category, name)}
              onRemove={() => remove(category)}
            />
          ))}
        </ListGroup>
      )}
    </Screen>
  );
}

type CategoryRowProps = {
  category: Category;
  onRename: (name: string) => void;
  onRemove: () => void;
};

function CategoryRow({ category, onRename, onRemove }: CategoryRowProps) {
  const [name, setName] = useState(category.name);

  const theme = useTheme();
  const t = useT();

  return (
    <View style={styles.categoryRow}>
      <Icon icon={Tag} color="inkMuted" />
      <TextInput
        accessibilityLabel={t('categories.name.label', { name: category.name })}
        value={name}
        onChangeText={setName}
        onEndEditing={() => onRename(name)}
        onSubmitEditing={() => onRename(name)}
        returnKeyType="done"
        selectionColor={theme.accent}
        style={[styles.flex, styles.nameInput, Type.body, { color: theme.ink }]}
      />
      <IconButton
        icon={Trash2}
        label={t('categories.delete.label', { name: category.name })}
        tone="danger"
        onPress={onRemove}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.two, alignItems: 'flex-start' },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: Spacing.three,
    paddingRight: Spacing.two,
    minHeight: Sizes.control + Spacing.two,
  },
  nameInput: { paddingVertical: Spacing.two },
  flex: { flex: 1 },
});
