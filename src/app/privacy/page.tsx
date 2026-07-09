import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Logo } from '@/components/brand/logo';

export const metadata: Metadata = {
  title: 'Privacy',
  description: 'Come Voyago tratta i tuoi dati personali.',
};

/**
 * Informativa privacy. Template onesto da completare con i dati del titolare
 * (segnaposto tra parentesi quadre) prima della messa in produzione.
 */
export default function PrivacyPage() {
  return (
    <div className="mx-auto min-h-dvh max-w-2xl px-6 py-10">
      <div className="mb-8 flex items-center justify-between">
        <Link href="/" aria-label="Torna alla home">
          <Logo />
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Home
        </Link>
      </div>

      <article className="space-y-6">
        <header className="space-y-1.5">
          <h1 className="font-display text-3xl font-semibold tracking-tight">Informativa privacy</h1>
          <p className="text-sm text-muted-foreground">Ultimo aggiornamento: [data].</p>
        </header>

        <Para title="Titolare del trattamento">
          Il titolare del trattamento è [nome/ragione sociale], contattabile all’indirizzo{' '}
          [email di contatto]. Per qualsiasi richiesta relativa ai tuoi dati puoi scrivere a questo
          indirizzo.
        </Para>

        <Para title="Dati che raccogliamo">
          <ul className="ml-5 list-disc space-y-1">
            <li>
              <strong>Account</strong>: indirizzo email e, se usi l’accesso Google, il nome fornito
              da Google.
            </li>
            <li>
              <strong>Contenuti dei viaggi</strong>: itinerari, giorni, tappe, indirizzi e
              coordinate, note, budget, checklist e allegati che carichi.
            </li>
            <li>
              <strong>Dati tecnici minimi</strong>: log di errore e di sicurezza necessari al
              funzionamento del servizio.
            </li>
          </ul>
        </Para>

        <Para title="Finalità e base giuridica">
          Trattiamo i dati per fornirti il servizio (esecuzione del contratto) e per garantirne la
          sicurezza (legittimo interesse). Non usiamo i tuoi dati per profilazione pubblicitaria.
        </Para>

        <Para title="Servizi di terze parti">
          Per erogare il servizio ci appoggiamo a fornitori che trattano dati per nostro conto o che
          ricevono dati strettamente necessari:
          <ul className="ml-5 mt-2 list-disc space-y-1">
            <li>
              <strong>Supabase</strong> (autenticazione, database e storage): conserva account e
              contenuti dei viaggi.
            </li>
            <li>
              <strong>OpenStreetMap / Nominatim</strong> e <strong>OSRM</strong>: ricevono i termini
              di ricerca e le coordinate per geocodifica e calcolo dei percorsi.
            </li>
            <li>
              <strong>Open-Meteo</strong>: riceve le coordinate per le previsioni meteo.
            </li>
          </ul>
          A questi servizi non inviamo la tua email né altri dati identificativi oltre al necessario.
        </Para>

        <Para title="Conservazione">
          Conserviamo i tuoi dati finché mantieni l’account. Quando elimini l’account, i dati e i
          file associati vengono rimossi.
        </Para>

        <Para title="I tuoi diritti">
          Puoi accedere ai tuoi dati, correggerli ed esportarli dall’app. Puoi{' '}
          <strong>eliminare definitivamente l’account e tutti i dati</strong> dalla pagina{' '}
          <Link href="/account" className="text-primary hover:underline">
            Account
          </Link>
          . Hai inoltre diritto di opposizione, limitazione e reclamo all’autorità di controllo
          competente.
        </Para>

        <Para title="Cookie">
          Usiamo esclusivamente cookie tecnici necessari a mantenere la sessione di autenticazione.
          Non usiamo cookie di profilazione.
        </Para>

        <Para title="Modifiche">
          Eventuali aggiornamenti a questa informativa saranno pubblicati in questa pagina con la
          nuova data di aggiornamento.
        </Para>
      </article>
    </div>
  );
}

function Para({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      <div className="text-sm leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}
