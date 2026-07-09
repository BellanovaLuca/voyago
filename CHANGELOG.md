# Changelog

Tutte le modifiche rilevanti a questo progetto sono documentate qui.
Formato ispirato a [Keep a Changelog](https://keepachangelog.com/it/1.1.0/);
il progetto segue [Semantic Versioning](https://semver.org/lang/it/).

## [Unreleased]

### Aggiunto
- **Test automatici**: suite unit con Vitest (validazione password, magic-byte
  upload, parsing/clamp import, geo, format, CSP, storage). Script `npm test`,
  `npm run test:watch`, `npm run test:coverage`.
- **CI GitHub Actions**: lint, typecheck, test (con coverage), build, `npm audit`
  (gate su high/critical di produzione) e secret-scan (gitleaks). Vedi `.github/`.
- **Pre-commit hook** (husky + lint-staged): ESLint sui file in stage.
- **Dependabot**: aggiornamenti settimanali di npm e GitHub Actions, raggruppati.
- **Gestione account** (`/account`): cambio email, cambio password (con
  reautenticazione) ed **eliminazione account** self-service (GDPR), inclusa la
  rimozione dei file su Storage.
- **Informativa privacy** pubblica (`/privacy`, template da completare).
- **`global-error.tsx`** e schermate di `loading` per `insights` e `trips/[tripId]`.
- **Logger centralizzato** (`src/lib/logger.ts`); ESLint vieta `console` altrove.
- Endpoint esterni (Nominatim/OSRM/Open-Meteo/tile) configurabili via env.

### Sicurezza
- **Password**: policy minima portata a 12 caratteri + complessità (lettera +
  numero) su registrazione e cambio/reset. Il login resta retro-compatibile.
- **CSP con nonce per-richiesta**: rimosso `'unsafe-inline'` dagli script in
  produzione (nonce + `strict-dynamic`), impostata dal middleware.
- **RLS**: le policy di `checklist_items` verificano ora anche `checklist_id`
  (chiuso un riferimento cross-tenant). `revoke`/`grant` espliciti sulle funzioni.
- **Upload**: validazione **magic-byte** di allegati e copertine (blocca SVG e
  file mascherati), cap dimensione e nome file sanitizzato/limitato.
- **Import Excel**: cap dimensione file e righe, validazione/clamp dei valori e
  delle date prima dell'insert.
- **Storage**: whitelist MIME sul bucket privato `attachments`.
- **Reset password**: gestione esplicita del link scaduto; niente più `catch` muto.
- **Registrazione**: rimossa la user-enumeration (messaggio neutro).
- **OAuth callback**: redirect basato sull'URL canonico, niente fiducia in
  `x-forwarded-host`.
- **`deleteTrip`** e cancellazione account rimuovono i file orfani su Storage.
- Migrazione **`0007_hardening.sql`**: RLS checklist, `search_path` su
  `set_updated_at`, vincoli di lunghezza sui testi, MIME del bucket, RPC
  `delete_user`.

### Note di upgrade
- Esegui la nuova migrazione `supabase/migrations/0007_hardening.sql`
  (o l'intero `supabase/setup.sql`).
- Aggiornati i dev-tool (Vitest 3) per azzerare vulnerabilità del toolchain.
  Restano 2 vulnerabilità **moderate** in `postcss` annidato dentro Next: non
  risolvibili senza cambiare major di Next (deferite).

## [0.1.0] — 2026-07-07

### Aggiunto
- Prima versione: dashboard viaggi, editor giorni/tappe con auto-save, drag &
  drop, geocoding + routing + meteo, viste Lista/Timeline/Mappa, budget,
  checklist, allegati, export PDF, tema chiaro/scuro. Supabase + RLS.
