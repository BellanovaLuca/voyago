# CLAUDE.md — Voyago (Project-specific)

> Valgono le **Regole Universali di Ingegneria del Software** (sezioni 1–13 del
> template condiviso: sicurezza, affidabilità, testing, osservabilità, ecc.).
> Questo file NON le ripete: aggiunge solo ciò che è specifico di questo repo
> (sezione 14 del template). In caso di conflitto prevalgono le regole universali.

## Stack

- **Next.js 15** (App Router) · **React 19** · **TypeScript** (strict, `noUncheckedIndexedAccess`)
- **Tailwind CSS 3** · design system locale in `src/components/ui`
- **Supabase**: Auth (email/password + Google), Postgres con **RLS**, Storage
- **TanStack Query** (cache + aggiornamenti ottimistici)
- Mappa **Leaflet**/OSM · Geocoding **Nominatim** · Routing **OSRM** · Meteo **Open-Meteo**
- Export PDF **@react-pdf/renderer** · Import Excel **xlsx** · **Vitest** per i test

## Comandi

| Comando | Descrizione |
| --- | --- |
| `npm run dev` | Server di sviluppo |
| `npm run build` | Build di produzione |
| `npm start` | Avvia la build |
| `npm run lint` | ESLint (vieta `console` fuori da `src/lib/logger.ts`) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Unit test (Vitest) |
| `npm run test:coverage` | Test con coverage |

## Layout e convenzioni

- `src/app/(auth)` pagine pubbliche di autenticazione; `src/app/(app)` area protetta.
- `src/lib/api/*` = accesso ai dati (nessuna business logic negli handler).
- `src/lib/supabase/{client,server,middleware}.ts` = client per browser/server/edge.
- `src/middleware.ts` **deve** stare in `src/` (struttura src/): refresh sessione,
  protezione route e **CSP con nonce** (vedi `src/lib/csp.ts`).
- Import con alias `@/*` → `src/*`.
- Stringhe UI in italiano (nessuna infra i18n al momento).

## Sicurezza specifica

- **RLS su ogni tabella**; ogni scrittura verifica la proprietà del record padre.
  Aggiungere una tabella ⇒ aggiungere le policy (select/insert/update/delete con
  USING + WITH CHECK) nella stessa migrazione.
- **Password nuove ≥ 12** con complessità: usa `src/lib/validation.ts` (non
  reintrodurre soglie locali). Il login resta retro-compatibile.
- **Upload**: valida sempre con `src/lib/upload.ts` (magic-byte), mai fidarsi di
  `file.type`. Niente SVG negli allegati.
- **CSP**: se aggiungi un host esterno, aggiorna `src/lib/csp.ts` (connect/img-src).
- **Migrazioni** idempotenti e retro-compatibili; numerate in `supabase/migrations/`
  e riflesse in `supabase/setup.sql`.

## Database

`profiles · trips · days · stops · attachments · checklists · checklist_items`.
Funzioni: `duplicate_trip` (SECURITY INVOKER), `delete_user` (SECURITY DEFINER,
cancellazione GDPR — l'app rimuove PRIMA i file su Storage).

## Owner

- Manutentore: **Luca Bellanova** (bellanova.luca@yahoo.it).
- Credenziali di test in `utenza-test.txt` (locale, mai committato).
