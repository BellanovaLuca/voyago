import { describe, it, expect } from 'vitest';
import {
  passwordIssue,
  emailSchema,
  loginSchema,
  signupSchema,
  MIN_PASSWORD_LENGTH,
  MAX_PASSWORD_LENGTH,
} from './validation';

describe('passwordIssue', () => {
  it('rifiuta password troppo corte', () => {
    expect(passwordIssue('Abc1')).toMatch(/almeno/i);
    expect(passwordIssue('a'.repeat(MIN_PASSWORD_LENGTH - 1))).not.toBeNull();
  });

  it('richiede almeno una lettera e un numero', () => {
    expect(passwordIssue('abcdefghijkl')).toMatch(/lettera e un numero/i); // solo lettere
    expect(passwordIssue('123456789012')).toMatch(/lettera e un numero/i); // solo cifre
  });

  it('accetta una password conforme', () => {
    expect(passwordIssue('viaggio2026sicuro')).toBeNull();
    expect(passwordIssue('abcdefgh1234')).toBeNull();
  });

  it('rifiuta password oltre il limite di bcrypt', () => {
    expect(passwordIssue('a1' + 'x'.repeat(MAX_PASSWORD_LENGTH))).toMatch(/troppo lunga/i);
  });
});

describe('emailSchema', () => {
  it('accetta email valide e ne fa trim', () => {
    expect(emailSchema.parse('  tu@esempio.com ')).toBe('tu@esempio.com');
  });
  it('rifiuta stringhe non-email', () => {
    expect(emailSchema.safeParse('non-una-email').success).toBe(false);
  });
});

describe('loginSchema', () => {
  it('NON impone la policy forte (account preesistenti)', () => {
    // password corta ma non vuota: il login deve accettarla
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'vecchia' }).success).toBe(true);
  });
  it('rifiuta password vuota', () => {
    expect(loginSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
  });
});

describe('signupSchema', () => {
  it('impone la policy forte', () => {
    expect(signupSchema.safeParse({ email: 'a@b.co', password: 'debole' }).success).toBe(false);
    expect(signupSchema.safeParse({ email: 'a@b.co', password: 'robusta2026ok' }).success).toBe(
      true,
    );
  });
});
