/**
 * Logger applicativo centralizzato (isomorfo: browser + server).
 *
 * In produzione emette JSON strutturato su console — catturato dalla piattaforma
 * di hosting (Vercel, container, ...) e inoltrabile a un aggregatore. In sviluppo
 * usa un formato leggibile. È l'UNICO punto in cui `console` è consentito
 * (vedi override in `.eslintrc.json`): il resto del codice usa questo modulo.
 *
 * Regole: mai PII in chiaro (email/token) nel contesto — passare id opachi.
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';
export type LogContext = Record<string, unknown>;

const isProd = process.env.NODE_ENV === 'production';

function write(level: LogLevel, message: string, context?: LogContext): void {
  if (isProd) {
    // eslint-disable-next-line no-console
    const sink = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
    sink(JSON.stringify({ level, message, time: new Date().toISOString(), ...context }));
    return;
  }
  const args = context ? [message, context] : [message];
  // eslint-disable-next-line no-console
  const sink =
    level === 'error'
      ? console.error
      : level === 'warn'
        ? console.warn
        : level === 'info'
          ? console.info
          : console.debug;
  sink(...args);
}

export const logger = {
  debug: (message: string, context?: LogContext) => write('debug', message, context),
  info: (message: string, context?: LogContext) => write('info', message, context),
  warn: (message: string, context?: LogContext) => write('warn', message, context),
  error: (message: string, context?: LogContext) => write('error', message, context),
};

/** Normalizza un valore `catch (unknown)` in un contesto di log serializzabile. */
export function errorContext(error: unknown): LogContext {
  if (error instanceof Error) {
    return { error: error.message, errorName: error.name };
  }
  return { error: String(error) };
}
