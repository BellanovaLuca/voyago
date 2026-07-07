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

---

## Struttura del progetto

```
src/
  app/
    (auth)/            # login, register, forgot/reset password (+ layout brandizzato)
    (app)/             # area autenticata: dashboard, /trips/[tripId]
    auth/callback/     # scambio code OAuth / magic-link → sessione
    layout.tsx         # font, provider (theme + react-query + toast)
    page.tsx           # landing pubblica
  components/
    ui/                # design system (button, card, input, dialog, dropdown, toast, …)
    auth/ app/ dashboard/ brand/ theme/
  lib/
    supabase/          # client browser/server/middleware + tipi
    api/               # accesso ai dati (trips, …)
    categories.ts format.ts utils.ts env.ts query-client.ts
  types/database.types.ts
  middleware.ts        # refresh sessione + protezione route (deve stare in src/)
supabase/migrations/   # SQL: schema, RLS, storage, funzioni
```

## Modello dati

`profiles` · `trips` · `days` · `stops` · `attachments` · `checklists` · `checklist_items`.
Ogni tabella ha `user_id` (default `auth.uid()`) e policy RLS che consentono
l'accesso **solo ai propri dati**; su insert/update si verifica anche la
proprietà del record padre per impedire riferimenti cross-tenant.

---

## Sicurezza & note

- **RLS attiva** su tutte le tabelle; bucket allegati **privato** (accesso via signed URL).
- Le coordinate e gli indirizzi inseriti manualmente o via geocoding sono validati lato DB
  (range lat/lng, costi/durate non negativi).
- Nominatim viene interrogato con **debounce** e **rate-limit ≤ 1 req/s** + cache, come da
  [Usage Policy](https://operations.osmfoundation.org/policies/nominatim/).
- La lunghezza minima password lato app è 8 caratteri: puoi irrigidirla in
  **Supabase → Authentication → Policies**.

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
- ✅ RLS su tutte le tabelle; review adversariale di correttezza/sicurezza superata

---

Mappe © OpenStreetMap contributors · Routing OSRM · Meteo Open-Meteo.
