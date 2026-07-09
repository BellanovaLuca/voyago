# Voyago 🧭

Pianifica e gestisci itinerari di viaggio organizzati per **giorni** e **tappe**.
Mappa interattiva, timeline, budget, meteo, checklist ed export PDF — sincronizzati
su ogni dispositivo tramite Supabase.

> Mobile-first, tema chiaro/scuro, auto-save. Costruito con Next.js (App Router),
> React, TypeScript, Tailwind CSS e Supabase.

---

## Stack

| Ambito | Tecnologia |
| --- | --- |
| Frontend | Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS 3 |
| Backend / Auth / DB / Storage | Supabase (Postgres + RLS, Auth email/password + Google, Storage) |
| Data layer | TanStack Query (cache + aggiornamenti ottimistici) |
| Mappa | Leaflet + tile OpenStreetMap (`react-leaflet`) |
| Geocoding | Nominatim (OSM) — debounce, rate-limit 1 req/s, cache locale |
| Distanze/tempi | OSRM pubblico, con fallback Haversine (linea d'aria) |
| Meteo | Open-Meteo |
| Drag & drop | dnd-kit |
| Export PDF | `@react-pdf/renderer` (client-side) |
| Tema | `next-themes` (chiaro/scuro + preferenza di sistema) |

Font: **Fraunces** (display), **Plus Jakarta Sans** (UI), **JetBrains Mono** (numeri/coordinate).

---

## Requisiti

- Node.js ≥ 20 (consigliato 22 — vedi `.nvmrc`)
- Un progetto **Supabase** gratuito (https://app.supabase.com)

---

## Setup

### 1. Installa le dipendenze

```bash
npm install
```

### 2. Crea il progetto Supabase ed esegui le migration

1. Crea un nuovo progetto su [app.supabase.com](https://app.supabase.com).
2. Apri **SQL Editor** ed esegui **in ordine** i file in `supabase/migrations/`:
   - `0001_schema.sql` — tabelle, enum, indici, trigger
   - `0002_rls.sql` — Row Level Security (ogni utente vede solo i propri dati)
   - `0003_storage.sql` — bucket `trip-covers` (pubblico) e `attachments` (privato)
   - `0004_functions.sql` — RPC `duplicate_trip`
   - `0005_currency_and_checklists.sql` — valuta per viaggio e checklist multiple
   - `0006_duplicate_trip_v2.sql` — `duplicate_trip` allineata a valuta/checklist + backfill
   - `0007_hardening.sql` — RLS checklist, vincoli lunghezza, MIME storage, RPC `delete_user`

   In alternativa esegui in un colpo solo `supabase/setup.sql` (concatenazione
   di tutte le migration), oppure usa la [Supabase CLI](https://supabase.com/docs/guides/cli):
   ```bash
   supabase link --project-ref <PROJECT_REF>
   supabase db push
   ```

### 3. Configura le variabili d'ambiente

```bash
cp .env.local.example .env.local
```

Compila `.env.local` con i valori da **Project Settings → API**:

```ini
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_NOMINATIM_EMAIL=tua@email.com   # consigliata dalla policy OSM
```

### 4. (Opzionale) Abilita l'accesso con Google

1. Supabase → **Authentication → Providers → Google** → abilita e inserisci
   `Client ID` / `Client Secret` (da Google Cloud Console → OAuth consent + credenziali).
2. In Google Cloud, aggiungi come **Authorized redirect URI**:
   `https://<project-ref>.supabase.co/auth/v1/callback`
3. Supabase → **Authentication → URL Configuration**: aggiungi
   `http://localhost:3000/**` (e l'URL di produzione) alle **Redirect URLs**.

> L'email/password funziona da subito. Se attivi la **conferma email**, l'utente
> riceve un link che passa da `/auth/callback`.

### 5. Avvia in sviluppo

```bash
npm run dev
```

Apri http://localhost:3000.

---

## Comandi

| Comando | Descrizione |
| --- | --- |
| `npm run dev` | Server di sviluppo |
| `npm run build` | Build di produzione |
| `npm start` | Avvia la build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Test unit (Vitest) |
| `npm run test:watch` | Test in watch mode |
| `npm run test:coverage` | Test con report di coverage |

---

## Testing

Test unit con **Vitest** sui moduli puri e sensibili (validazione password,
verifica magic-byte degli upload, parsing/clamp dell'import, geo/format, CSP,
storage). I file `*.test.ts` sono accanto al codice che coprono.

```bash
npm test              # esecuzione singola
npm run test:coverage # con coverage (report testuale + lcov)
```

La **CI** (`.github/workflows/ci.yml`) esegue a ogni push/PR: lint, typecheck,
test, build, `npm audit` (blocca su high/critical di produzione) e secret-scan
(gitleaks). Un hook **pre-commit** (husky + lint-staged) lancia ESLint sui file
in stage. **Dependabot** propone gli aggiornamenti settimanali.

---

## Deploy in produzione

1. **Hosting** (es. Vercel): imposta le variabili d'ambiente di `.env.local.example`.
   `NEXT_PUBLIC_SITE_URL` deve essere l'URL pubblico reale (usato per redirect
   OAuth e cambio email).
2. **Supabase → Authentication → URL Configuration**: aggiungi l'URL di
   produzione (`https://tuo-dominio/**`) alle **Redirect URLs**.
3. **Migrazioni**: applica in staging e poi in produzione fino a `0007` incluso.
4. **CSP**: se punti gli endpoint esterni a host diversi dai default, aggiorna
   `src/lib/csp.ts` (direttive `connect-src`/`img-src`).
5. **Osservabilità** (consigliato): collega un error-tracker (es. Sentry) al
   `logger` e configura i backup di Supabase.

> I servizi pubblici **Nominatim** e **OSRM** non hanno SLA di produzione: per
> un traffico reale usa un mirror o un'istanza self-hosted (configurabili via env).

---

## Struttura del progetto

```
src/
  app/
    (auth)/            # login, register, forgot/reset password (+ layout brandizzato)
    (app)/             # area autenticata: dashboard, insights, /trips/[tripId], /account
    auth/callback/     # scambio code OAuth / magic-link → sessione
    privacy/           # informativa privacy (pubblica)
    global-error.tsx   # error boundary del root layout
    layout.tsx         # font, provider (theme + react-query + toast)
    page.tsx           # landing pubblica
  components/
    ui/                # design system (button, card, input, dialog, dropdown, toast, …)
    auth/ app/ dashboard/ editor/ insights/ account/ brand/ theme/
  lib/
    supabase/          # client browser/server/middleware + tipi
    api/               # accesso ai dati (trips, checklist, attachments, account, storage)
    validation.ts upload.ts logger.ts csp.ts env.ts categories.ts format.ts utils.ts
  types/database.types.ts
  middleware.ts        # refresh sessione + protezione route + CSP nonce (deve stare in src/)
supabase/migrations/   # SQL: schema, RLS, storage, funzioni, hardening
```

## Modello dati

`profiles` · `trips` · `days` · `stops` · `attachments` · `checklists` · `checklist_items`.
Ogni tabella ha `user_id` (default `auth.uid()`) e policy RLS che consentono
l'accesso **solo ai propri dati**; su insert/update si verifica anche la
proprietà del record padre per impedire riferimenti cross-tenant.

Funzioni RPC: `duplicate_trip` (SECURITY INVOKER, duplica un viaggio proprio) e
`delete_user` (SECURITY DEFINER, cancellazione GDPR: l'app rimuove prima i file
su Storage, poi la RPC elimina l'utente con cascade su tutte le tabelle).

---

## Sicurezza & note

- **RLS attiva** su tutte le tabelle; ogni scrittura verifica la proprietà del record
  padre (incluso `checklist_id`). Bucket allegati **privato** (signed URL, whitelist MIME).
- **CSP con nonce** per-richiesta (impostata dal middleware): niente `'unsafe-inline'`
  per gli script in produzione. Header di sicurezza in `next.config.mjs`.
- **Upload** validati via **magic-byte** (non l'estensione): niente SVG né file mascherati.
- **Import Excel** con cap di dimensione/righe e validazione/clamp dei valori prima dell'insert.
- **Password nuove ≥ 12 caratteri** con complessità (registrazione e cambio/reset);
  il cambio password da loggato richiede la password attuale. Il login resta
  retro-compatibile con le password esistenti.
- **Account & privacy**: da `/account` l'utente può cambiare email/password ed
  **eliminare l'account e tutti i dati** (inclusi i file su Storage). Informativa in `/privacy`.
- Le coordinate e gli indirizzi (manuali o da geocoding) sono validati lato DB
  (range lat/lng, costi/durate non negativi, lunghezze massime dei testi).
- Nominatim viene interrogato con **debounce** e **rate-limit ≤ 1 req/s** + cache, come da
  [Usage Policy](https://operations.osmfoundation.org/policies/nominatim/).

## Stato — completo

Tutte le funzionalità del brief sono implementate e la build di produzione passa:

- ✅ Dashboard viaggi: crea / duplica / archivia / elimina (ottimistico, con undo)
- ✅ Editor giorni & tappe con editing inline e **auto-save** (indicatore di stato)
- ✅ **Drag & drop** tappe dentro/tra i giorni, con ricalcolo distanze al riordino
- ✅ **Geocoding** Nominatim (autocomplete, rate-limit ≤1 req/s, cache) +
  distanze/tempi **OSRM** con fallback **Haversine**
- ✅ Tre viste commutabili: **Lista / Timeline / Mappa** (Leaflet, marker numerati + percorso)
- ✅ **Budget** sticky (per giorno + totale), **meteo** Open-Meteo per giorno
- ✅ **Checklist** per viaggio (categorie, progress), **allegati** per tappa (Storage privato)
- ✅ **Export PDF** stampabile, tema chiaro/scuro, responsive mobile-first
- ✅ **Account**: cambio email/password ed eliminazione account (GDPR) + privacy policy
- ✅ RLS su tutte le tabelle; **CSP con nonce**, upload validati via magic-byte
- ✅ **Test** (Vitest) + **CI** (lint/typecheck/test/build/audit/secret-scan) + Dependabot

---

Mappe © OpenStreetMap contributors · Routing OSRM · Meteo Open-Meteo.
