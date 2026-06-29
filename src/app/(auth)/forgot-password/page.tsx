import type { Metadata } from 'next';
import Link from 'next/link';
import { ForgotForm } from './forgot-form';

export const metadata: Metadata = { title: 'Recupera password' };

export default function ForgotPasswordPage() {
  return (
    <div className="space-y-7">
      <div className="space-y-1.5">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Password dimenticata</h1>
        <p className="text-muted-foreground">
          Inserisci la tua email: ti invieremo un link per reimpostarla.
        </p>
      </div>
      <ForgotForm />
      <p className="text-center text-sm text-muted-foreground">
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Torna all’accesso
        </Link>
      </p>
    </div>
  );
}
