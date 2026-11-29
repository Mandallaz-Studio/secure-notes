import { getLanguage, setLanguage, t, translate, type Message } from '@/i18n';
import { en } from '@/i18n/en';
import { fr, type MessageKey } from '@/i18n/fr';

const forms = (message: Message): string[] =>
  typeof message === 'string' ? [message] : [message.one, message.other];

const paramsOf = (message: Message): string[] =>
  [...new Set(forms(message).flatMap((text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1])))].sort();

describe('dictionnaires', () => {
  const keys = Object.keys(fr) as MessageKey[];

  it('ont les mêmes clés', () => {
    expect(Object.keys(en).sort()).toEqual([...keys].sort());
  });

  it.each(keys)('« %s » a les mêmes paramètres dans chaque langue', (key) => {
    expect(paramsOf(en[key])).toEqual(paramsOf(fr[key]));
  });

  it.each(keys)('« %s » est un pluriel dans les deux langues, ou dans aucune', (key) => {
    expect(typeof en[key]).toBe(typeof fr[key]);
  });

  it('ne laissent aucun texte vide', () => {
    for (const key of keys) {
      for (const text of [...forms(fr[key]), ...forms(en[key])]) expect(text.trim()).not.toBe('');
    }
  });
});

describe('translate', () => {
  it('remplace les paramètres', () => {
    expect(translate('en', 'note.openAttachment', { name: 'devis.pdf' })).toBe('Open devis.pdf');
    expect(translate('fr', 'note.openAttachment', { name: 'devis.pdf' })).toBe('Ouvrir devis.pdf');
  });

  it('choisit le pluriel selon la langue', () => {
    expect(translate('fr', 'count.notes', { count: 0 })).toBe('0 note');
    expect(translate('en', 'count.notes', { count: 0 })).toBe('0 notes');
    expect(translate('fr', 'count.notes', { count: 1 })).toBe('1 note');
    expect(translate('en', 'count.notes', { count: 1 })).toBe('1 note');
    expect(translate('fr', 'count.notes', { count: 2 })).toBe('2 notes');
    expect(translate('en', 'count.notes', { count: 2 })).toBe('2 notes');
  });

  it('laisse en place un paramètre absent', () => {
    expect(translate('en', 'note.openAttachment')).toBe('Open {name}');
  });
});

describe('t', () => {
  const initial = getLanguage();
  afterEach(() => setLanguage(initial));

  it('suit la langue courante', () => {
    setLanguage('en');
    expect(t('browser.newNote')).toBe('New note');
    setLanguage('fr');
    expect(t('browser.newNote')).toBe('Nouvelle note');
  });
});
