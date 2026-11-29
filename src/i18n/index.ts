import { en } from '@/i18n/en';
import { fr, type MessageKey } from '@/i18n/fr';

/**
 * Traduction de l'interface : français et anglais.
 *
 * `t()` lit la langue courante au moment de l'appel ; il sert tel quel hors des
 * composants (messages d'erreur, dialogues). Un composant passe par `useT()`
 * (voir `language-preference`), pour être redessiné quand la langue change.
 */

export type Language = 'fr' | 'en';
export type { MessageKey };

/** Texte simple, ou formes du singulier et du pluriel choisies selon `count`. */
export type Message = string | { one: string; other: string };

export type MessageParams = Record<string, string | number>;

const DICTIONARIES: Record<Language, Record<MessageKey, Message>> = { fr, en };

/** Langue des réglages du téléphone : le français s'il est demandé, sinon l'anglais. */
export function deviceLanguage(): Language {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale;
    return locale.toLowerCase().startsWith('fr') ? 'fr' : 'en';
  } catch {
    return 'en';
  }
}

let current: Language = deviceLanguage();

export function getLanguage(): Language {
  return current;
}

export function setLanguage(language: Language): void {
  current = language;
}

/** Locale des dates et des nombres pour la langue courante. */
export function locale(language: Language = current): string {
  if (language === 'fr') return 'fr-FR';
  try {
    const device = Intl.DateTimeFormat().resolvedOptions().locale;
    if (device.toLowerCase().startsWith('en')) return device;
  } catch {
    // Locale par défaut ci-dessous.
  }
  return 'en-US';
}

/** En français, 0 et 1 prennent le singulier ; en anglais, 1 seulement. */
function isSingular(language: Language, count: number): boolean {
  return language === 'fr' ? Math.abs(count) < 2 : Math.abs(count) === 1;
}

export function translate(language: Language, key: MessageKey, params?: MessageParams): string {
  const message = DICTIONARIES[language][key] ?? fr[key] ?? key;
  let text: string;
  if (typeof message === 'string') {
    text = message;
  } else {
    const count = Number(params?.count ?? 0);
    text = isSingular(language, count) ? message.one : message.other;
  }
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

export type Translate = (key: MessageKey, params?: MessageParams) => string;

/** Texte dans la langue courante. */
export const t: Translate = (key, params) => translate(current, key, params);
