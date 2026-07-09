<!--
  Compila le sezioni sotto. PR piccole e focalizzate (< ~400 righe) hanno review
  migliori. Vedi CLAUDE.md §8.3.
-->

## Scopo
<!-- Cosa fa questa PR e perché (il "perché", non il "cosa" del diff). -->

## Modifiche principali
<!-- Elenco puntato dei cambiamenti rilevanti. -->

-

## Test plan
<!-- Come hai verificato: test aggiunti, comandi eseguiti, verifica manuale. -->

- [ ] `npm run lint`
- [ ] `npm run typecheck`
- [ ] `npm test`
- [ ] `npm run build`
- [ ] Verifica manuale del flusso interessato

## Rischi e rollback
<!-- Cosa può rompersi? Come si torna indietro? Migrazioni DB coinvolte? -->

## Checklist
- [ ] Nessun segreto committato
- [ ] Migrazioni DB idempotenti e retro-compatibili (se presenti)
- [ ] Documentazione aggiornata (README / .env.example / CHANGELOG)
- [ ] Considerati sicurezza e RLS se cambia la superficie d'attacco
