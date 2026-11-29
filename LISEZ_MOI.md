# Secure Notes

*[English version](README.md)*

Une app de notes pour Android et iOS (React Native / Expo) qui chiffre vos notes sur
l'appareil avant que quoi que ce soit n'en sorte. La synchronisation par Supabase est
facultative : sans elle, l'app n'émet aucune requête réseau.

Le serveur ne voit jamais le texte en clair. Il ne stocke que des blocs chiffrés, avec
des identifiants, des dates et des tailles.

## Captures d'écran

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/fr/notes-list.png" width="240" alt="Liste des notes avec catégories et une note mise en avant"></td>
    <td align="center"><img src="docs/screenshots/fr/editor.png" width="240" alt="Éditeur riche avec titres, listes, cases à cocher et surlignage"></td>
    <td align="center"><img src="docs/screenshots/fr/notes-list-dark.png" width="240" alt="Liste des notes en thème sombre"></td>
  </tr>
  <tr>
    <td align="center">Notes, catégories et mise en avant</td>
    <td align="center">Éditeur riche</td>
    <td align="center">Thème sombre</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/fr/editor-dark.png" width="240" alt="Une recette dans l'éditeur, thème sombre"></td>
    <td align="center"><img src="docs/screenshots/fr/onboarding.png" width="240" alt="Accueil : créer un coffre ou le restaurer avec une phrase de récupération"></td>
    <td align="center"><img src="docs/screenshots/fr/settings.png" width="240" alt="Réglages : thème, verrouillage, masquage dans les apps récentes, recréation du coffre"></td>
  </tr>
  <tr>
    <td align="center">Éditeur, thème sombre</td>
    <td align="center">Créer ou restaurer un coffre</td>
    <td align="center">Confidentialité et coffre</td>
  </tr>
</table>

L'écran de la phrase de récupération n'apparaît pas ici : l'app y bloque les captures
d'écran.

## Fonctionnalités

- **Chiffrement de bout en bout.** Notes, catégories, fichiers joints et images collées
  sont chiffrés en XChaCha20-Poly1305, avec une clé aléatoire par élément.
- **Récupération par la phrase seulement.** Une phrase BIP39 de 24 mots (256 bits
  d'entropie) est affichée une seule fois, à la création. Elle n'est jamais conservée ;
  la clé maîtresse qui en dérive est gardée dans le trousseau (Keychain / Keystore) de
  l'appareil.
- **Base locale chiffrée** (SQLCipher). L'app refuse d'ouvrir la base si SQLCipher
  manque au build.
- **Éditeur riche** : couleurs, surlignage, souligné, italique et tailles de titre, avec
  la prise en charge de Markdown, des thèmes clair et sombre, des catégories et
  l'archivage.
- **Français et anglais.** L'interface suit la langue du téléphone, ou celle choisie
  dans les réglages. La phrase de récupération utilise toujours la liste de mots BIP39
  française.
- **Synchronisation facultative** avec une instance Supabase. Son adresse et sa clé
  publique se changent dans l'app : vous pouvez l'héberger vous-même.
- **Fichiers joints et images**, dans un quota de 50 Mo par utilisateur, imposé par le
  serveur.
- **Partage par lien.** Une note partagée reçoit sa propre clé aléatoire, portée par le
  fragment de l'adresse (`https://<site>/s/<id>#<clé>`), que les navigateurs n'envoient
  jamais au serveur. Les partages sont révocables.
- **Lecteur web en lecture seule** pour les liens partagés, et une extension de
  navigateur qui affiche un QR code pour recevoir une note sur un téléphone.
- **Confidentialité.** Verrouillage de l'app (code, schéma, empreinte ou visage de
  l'appareil), masquage dans le sélecteur d'apps et blocage des captures d'écran.
- **Export et recréation du compte.** Exportez vos données, puis créez un nouveau
  coffre avec une nouvelle phrase et migrez-y tout.

## Organisation du projet

```
src/app/          Écrans Expo Router (chaque fichier est une route)
src/components/   Composants d'interface partagés
src/crypto/       Dérivation de clés, AEAD, phrase BIP39, remplissage, découpage
src/i18n/         Traductions de l'interface (français, anglais)
src/notes/        Modèle des notes, base locale (SQLite), import/export, texte riche
src/sync/         Moteur de synchronisation et client Supabase
src/share/        Liens de partage, envoi par QR code et révocation
src/vault/        État du coffre, stockage des clés et retrait du compte
src/security/     Confidentialité de l'app et protection du presse-papiers
extension/        Extension de navigateur (Manifest V3, « Secure Notes — Recevoir »)
supabase/         Migrations SQL du serveur de synchronisation
public/           Fichiers statiques du lecteur web (_headers, .well-known)
plugins/          Plugin de configuration Expo (signature des versions Android)
```

Pour aller plus loin : [`AGENTS.md`](AGENTS.md) (conventions pour les agents IA),
[`PLAN.md`](PLAN.md) (choix de conception et journal de développement),
[`AUDIT-SECURITE.md`](AUDIT-SECURITE.md) (audit de sécurité et état des corrections).

## Démarrage

Prérequis : Node.js (LTS), et Android Studio ou Xcode pour les builds natifs.

```bash
npm install
```

L'app utilise des modules natifs (libsodium, SQLCipher, stockage sécurisé) : elle **ne
fonctionne pas dans Expo Go**. Construisez d'abord un client de développement :

```bash
npm run android    # expo run:android
npm run ios        # expo run:ios
```

Puis lancez Metro pour ce client :

```bash
npm start
```

La cible web ne sert que la page de lecture des notes partagées. Ce n'est pas une app
complète.

## Configuration

Placez les réglages de Supabase et du site de partage dans `.env.local` (ignoré par
git) :

```bash
EXPO_PUBLIC_SUPABASE_URL=https://<votre-projet>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<clé anon>
EXPO_PUBLIC_SHARE_BASE_URL=https://<votre-site-de-partage>
```

- Les trois sont facultatifs. Sans eux, l'app fonctionne entièrement hors ligne.
- La clé anon est publique par conception ; la sécurité au niveau des lignes (RLS)
  protège les données.
- Si `EXPO_PUBLIC_SHARE_BASE_URL` est une adresse `https://`, l'app s'enregistre aussi
  pour ouvrir directement les liens `<site>/s/…` (Android App Links, iOS Universal
  Links). Le site doit alors servir `.well-known/assetlinks.json` et
  `apple-app-site-association`.

### Serveur Supabase

Appliquez dans l'ordre les migrations de `supabase/migrations/`, avec la CLI Supabase
ou l'éditeur SQL. Puis, dans **Authentication → Sign In / Providers → Email**,
désactivez **Confirm email**. Les comptes utilisent une adresse synthétique dérivée de
la phrase de récupération : aucun e-mail n'est jamais envoyé.

## Scripts

| Commande | Rôle |
|---|---|
| `npm start` | Lance le serveur de développement Expo |
| `npm run android` / `npm run ios` | Construit et lance un client de développement natif |
| `npm test` | Lance les tests Jest (crypto, notes, synchronisation, partage, coffre, traductions) |
| `npm run typecheck` | Vérification TypeScript (`tsc --noEmit`) |
| `npm run lint` | Analyse ESLint (`eslint-config-expo`) |
| `npm run extension` | Construit l'extension de navigateur dans `extension/dist` |

Lancez `npm run lint` et `npm run typecheck` avant chaque commit.

## Versions de production

Les builds et les publications passent par EAS. Le dépôt n'a pas encore de `eas.json` :
créez-le d'abord (`npx eas-cli@latest build:configure`), puis :

```bash
npx eas-cli@latest build --platform android
npx eas-cli@latest submit --platform android
```

La signature des versions est configurée par
[`plugins/with-release-signing.js`](plugins/with-release-signing.js). Les magasins de
clés et les secrets de signature doivent rester hors de git (`*.jks`, `*.p12` et
`*.key` sont ignorés).

## Sécurité

La conception cryptographique, le modèle de menace et les points ouverts sont décrits
dans [`PLAN.md`](PLAN.md) et [`AUDIT-SECURITE.md`](AUDIT-SECURITE.md). Si vous trouvez
une vulnérabilité, signalez-la en privé au mainteneur plutôt que d'ouvrir un ticket
public.

## Licence

Aucune licence n'a encore été choisie. Tous les droits sont réservés à l'auteur tant
qu'aucune n'est ajoutée.
