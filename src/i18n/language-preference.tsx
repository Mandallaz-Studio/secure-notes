import { createContext, use, useState, type ReactNode } from 'react';

import {
  deviceLanguage,
  setLanguage,
  translate,
  type Language,
  type Translate,
} from '@/i18n';
import { getPref, setPref } from '@/storage/prefs';

export type LanguagePreference = 'system' | Language;

type LanguageContextValue = {
  /** Choix de l'utilisateur. */
  preference: LanguagePreference;
  /** Langue réellement appliquée. */
  language: Language;
  setPreference: (preference: LanguagePreference) => void;
  t: Translate;
};

const PREF_LANGUAGE = 'language-preference';

const LanguageContext = createContext<LanguageContextValue | null>(null);

function parsePreference(value: string | null): LanguagePreference {
  return value === 'fr' || value === 'en' ? value : 'system';
}

function resolve(preference: LanguagePreference): Language {
  return preference === 'system' ? deviceLanguage() : preference;
}

/** Une fonction `t` par langue : sa référence change avec la langue. */
const TRANSLATORS: Record<Language, Translate> = {
  fr: (key, params) => translate('fr', key, params),
  en: (key, params) => translate('en', key, params),
};

export function LanguagePreferenceProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<LanguagePreference>(() => {
    const saved = parsePreference(getPref(PREF_LANGUAGE));
    // Avant le premier rendu : les textes produits hors des composants suivent.
    setLanguage(resolve(saved));
    return saved;
  });
  const language = resolve(preference);

  const setPreference = (next: LanguagePreference) => {
    setLanguage(resolve(next));
    setPreferenceState(next);
    setPref(PREF_LANGUAGE, next);
  };

  return (
    <LanguageContext value={{ preference, language, setPreference, t: TRANSLATORS[language] }}>
      {children}
    </LanguageContext>
  );
}

export function useLanguagePreference(): LanguageContextValue {
  const value = use(LanguageContext);
  if (!value) {
    throw new Error('useLanguagePreference doit être utilisé sous LanguagePreferenceProvider');
  }
  return value;
}

/** Fonction de traduction d'un composant, redessiné quand la langue change. */
export function useT(): Translate {
  return useLanguagePreference().t;
}
