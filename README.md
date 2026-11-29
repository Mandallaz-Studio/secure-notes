# Secure Notes

*[Version française](LISEZ_MOI.md)*

A note-taking app for Android and iOS (React Native / Expo) where your notes are
encrypted on the device before anything leaves it. Cloud sync through Supabase is
optional: with sync off, the app makes no network requests at all.

The server never sees plaintext. It stores only encrypted blobs plus identifiers,
dates and sizes.

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/en/notes-list.png" width="240" alt="Note list with categories and a pinned note"></td>
    <td align="center"><img src="docs/screenshots/en/editor.png" width="240" alt="Rich-text editor with headings, lists, checkboxes and highlight"></td>
    <td align="center"><img src="docs/screenshots/en/notes-list-dark.png" width="240" alt="Note list in dark theme"></td>
  </tr>
  <tr>
    <td align="center">Notes, categories and starring</td>
    <td align="center">Rich-text editor</td>
    <td align="center">Dark theme</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/en/editor-dark.png" width="240" alt="A recipe note in the editor, dark theme"></td>
    <td align="center"><img src="docs/screenshots/en/onboarding.png" width="240" alt="Welcome screen: create a vault or restore from a recovery phrase"></td>
    <td align="center"><img src="docs/screenshots/en/settings.png" width="240" alt="Settings: theme, language, app lock, hide in recents, vault re-creation"></td>
  </tr>
  <tr>
    <td align="center">Editor, dark theme</td>
    <td align="center">Create or restore a vault</td>
    <td align="center">Theme, language and vault settings</td>
  </tr>
</table>

The recovery-phrase screen does not appear here because the app blocks screen capture
on it.

## Features

- **End-to-end encryption.** Notes, categories, attachments and pasted images are
  encrypted with XChaCha20-Poly1305 using per-item random keys.
- **Recovery by phrase only.** A 24-word BIP39 phrase (256 bits of entropy) is shown
  once at creation. It is never stored; the derived master key lives in the device
  Keychain / Keystore.
- **Encrypted local database** (SQLCipher). The app refuses to open the database if
  SQLCipher is missing from the build.
- **Rich-text editor** with colours, highlights, underline, italics and heading sizes,
  plus Markdown support, light and dark themes, categories and archiving.
- **English and French.** The interface follows the phone's language, or the one
  picked in settings. The recovery phrase always uses the French BIP39 word list.
- **Optional sync** to a Supabase instance. The instance URL and anon key can be
  changed inside the app, so you can self-host.
- **Attachments and images** under a 50 MB per-user quota, enforced server-side.
- **Link sharing.** A shared note gets its own random key, carried in the URL
  fragment (`https://<site>/s/<id>#<key>`), which browsers never send to the server.
  Shares can be revoked.
- **Read-only web reader** for shared links, plus a browser extension that shows a QR
  code for receiving a note on a phone.
- **Privacy options.** App lock (device passcode, pattern, fingerprint or face), hide
  in the app switcher, and blocked screen capture.
- **Export and account re-creation.** Export your data, then create a new vault with
  a new phrase and migrate everything.

## Project layout

```
src/app/          Expo Router screens (every file here is a route)
src/components/   Shared UI components
src/crypto/       Key derivation, AEAD, BIP39 mnemonic, padding, chunking
src/i18n/         Interface translations (French, English)
src/notes/        Note model, local store (SQLite), import/export, rich text
src/sync/         Sync engine and Supabase client
src/share/        Share links, handoff and revocation
src/vault/        Vault state, key storage and account retirement
src/security/     App privacy and clipboard protection
extension/        Browser extension (Manifest V3, "Secure Notes — Recevoir")
supabase/         SQL migrations for the sync backend
public/           Static files for the web reader (_headers, .well-known)
plugins/          Expo config plugin (Android release signing)
```

Further reading: [`AGENTS.md`](AGENTS.md) (conventions for AI agents),
[`PLAN.md`](PLAN.md) (design decisions and development log, in French),
[`AUDIT-SECURITE.md`](AUDIT-SECURITE.md) (security audit and remediation status).

## Getting started

Requirements: Node.js (LTS), and Android Studio or Xcode for native builds.

```bash
npm install
```

The app uses native modules (libsodium, SQLCipher, secure storage), so it **does not
run in Expo Go**. Build a development client first:

```bash
npm run android    # expo run:android
npm run ios        # expo run:ios
```

Then start Metro for the dev client:

```bash
npm start
```

The web target only serves the read-only share page. It is not a full app.

## Configuration

Copy your Supabase and share-site settings into `.env.local` (it is git-ignored):

```bash
EXPO_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon key>
EXPO_PUBLIC_SHARE_BASE_URL=https://<your-share-site>
```

- All three are optional. Without them, the app runs fully offline.
- The anon key is public by design; row-level security protects the data.
- If `EXPO_PUBLIC_SHARE_BASE_URL` is an `https://` URL, the app is also registered to
  open `<site>/s/…` links directly (Android app links, iOS universal links). Those
  links need the site to serve `.well-known/assetlinks.json` and
  `apple-app-site-association`.

### Supabase backend

Apply the migrations in `supabase/migrations/` in order, with the Supabase CLI or the
SQL editor. Then in **Authentication → Sign In / Providers → Email**, disable
**Confirm email**. Accounts use a synthetic address derived from the recovery phrase,
so no email is ever sent.

## Scripts

| Command | Purpose |
|---|---|
| `npm start` | Start the Expo dev server |
| `npm run android` / `npm run ios` | Build and run a native development client |
| `npm test` | Run the Jest test suite (crypto, notes, sync, sharing, vault, translations) |
| `npm run typecheck` | TypeScript check (`tsc --noEmit`) |
| `npm run lint` | Lint with ESLint (`eslint-config-expo`) |
| `npm run extension` | Build the browser extension into `extension/dist` |

Run `npm run lint` and `npm run typecheck` before committing.

## Building for release

Builds and submissions are meant to run on EAS. There is no `eas.json` in the repo
yet, so create one first (`npx eas-cli@latest build:configure`), then:

```bash
npx eas-cli@latest build --platform android
npx eas-cli@latest submit --platform android
```

Release signing is configured by [`plugins/with-release-signing.js`](plugins/with-release-signing.js).
Keystores and signing secrets must stay out of git (`*.jks`, `*.p12`, `*.key` are
ignored).

## Security

The cryptographic design, threat model and open items are documented in
[`PLAN.md`](PLAN.md) and [`AUDIT-SECURITE.md`](AUDIT-SECURITE.md). If you find a
vulnerability, please report it privately to the maintainer rather than opening a
public issue.

## License

No license has been chosen yet. All rights are reserved by the author until one is
added.
