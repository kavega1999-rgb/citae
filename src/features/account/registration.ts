import { z } from 'zod';

/** Keeps the digits of a phone number, with the leading + when the person wrote one. */
export function cleanPhone(value: string) {
  const text = value.trim(), digits = text.replace(/\D/g, '');
  return text.startsWith('+') ? `+${digits}` : digits;
}

const personName = (missing: string) => z.string().trim().min(2, missing).max(60, 'Usa máximo 60 caracteres.').regex(/^[\p{L}\p{M} .'-]+$/u, 'Usa solo letras.');

/** What a new owner fills in to create their account, in one step. */
export const registrationSchema = z.object({
  firstName: personName('Escribe tu nombre.'),
  lastName: personName('Escribe tu apellido.'),
  phone: z.string().transform(cleanPhone).pipe(z.string().regex(/^\+?\d{10,15}$/, 'Escribe tu celular con sus 10 dígitos.')),
  email: z.string().trim().toLowerCase().max(254, 'El correo es demasiado largo.').email('Escribe un correo válido.'),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.').max(72, 'La contraseña admite máximo 72 caracteres.'),
});
export type Registration = z.infer<typeof registrationSchema>;

export const fullName = (r: Pick<Registration, 'firstName' | 'lastName'>) => `${r.firstName} ${r.lastName}`.replace(/\s+/g, ' ').trim();

/** First problem of a form, in words the person can act on. */
export function firstProblem(error: z.ZodError) { return error.issues[0]?.message ?? 'Revisa los datos e inténtalo de nuevo.'; }
