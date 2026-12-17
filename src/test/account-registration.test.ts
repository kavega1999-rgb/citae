import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ rpc: vi.fn(), createUser: vi.fn(), deleteUser: vi.fn(), upsert: vi.fn() }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { rpc: mock.rpc, auth: { admin: { createUser: mock.createUser, deleteUser: mock.deleteUser } }, from: () => ({ upsert: mock.upsert }) } }));
const headers = vi.hoisted(() => ({ values: {} as Record<string, string> }));
vi.mock('@tanstack/react-start/server', () => ({ getRequestIP: () => undefined, getRequestHeader: (name: string) => headers.values[name] }));
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => ({
    inputValidator: (schema: { parse: (v: unknown) => unknown }) => ({
      handler: (fn: (v: { data: unknown }) => unknown) => async (input: { data: unknown }) => fn({ data: schema.parse(input.data) }),
    }),
  }),
}));
import { registerAccount } from '@/features/account/account.functions';
import { registrationSchema } from '@/features/account/registration';

const input = { firstName: ' Ana ', lastName: 'Ruiz Gómez', phone: '300 123 4567', email: ' Ana@Correo.com ', password: 'secreto123' };
beforeEach(() => {
  vi.resetAllMocks();
  headers.values = { 'cf-connecting-ip': '203.0.113.7', 'x-forwarded-for': '1.2.3.4, 203.0.113.7' };
  mock.rpc.mockResolvedValue({ data: true, error: null });
  mock.createUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
  mock.upsert.mockResolvedValue({ error: null });
});

describe('account registration in one step', () => {
  it('asks for first name, last name, phone, email and password', () => {
    for (const key of Object.keys(input)) expect(registrationSchema.safeParse({ ...input, [key]: '' }).success).toBe(false);
    expect(registrationSchema.parse(input)).toEqual({ firstName: 'Ana', lastName: 'Ruiz Gómez', phone: '3001234567', email: 'ana@correo.com', password: 'secreto123' });
  });
  it('rejects short passwords and incomplete phone numbers', () => {
    expect(registrationSchema.safeParse({ ...input, password: '1234567' }).success).toBe(false);
    expect(registrationSchema.safeParse({ ...input, phone: '300123' }).success).toBe(false);
  });
  it('creates the account already confirmed, so no verification email is needed', async () => {
    expect(await registerAccount({ data: input })).toEqual({ ok: true });
    expect(mock.createUser).toHaveBeenCalledWith({ email: 'ana@correo.com', password: 'secreto123', email_confirm: true });
  });
  it('saves the full name and phone on the profile', async () => {
    await registerAccount({ data: input });
    expect(mock.upsert).toHaveBeenCalledWith({ id: 'user-1', full_name: 'Ana Ruiz Gómez', phone: '3001234567' });
  });
  it('tells the person when the email already has an account', async () => {
    mock.createUser.mockResolvedValue({ data: { user: null }, error: { code: 'email_exists', message: 'exists' } });
    expect(await registerAccount({ data: input })).toEqual({ ok: false, error: 'Ya existe una cuenta con este correo. Ingresa o recupera tu contraseña.' });
    expect(mock.upsert).not.toHaveBeenCalled();
  });
  it('creates nothing once the origin passed its hourly limit', async () => {
    mock.rpc.mockResolvedValue({ data: false, error: null });
    expect(await registerAccount({ data: input })).toMatchObject({ ok: false });
    expect(mock.rpc).toHaveBeenCalledWith('allow_signup', { p_caller: '203.0.113.7' });
    expect(mock.createUser).not.toHaveBeenCalled();
  });
  it('ignores an address the visitor wrote and counts the one the network reports', async () => {
    headers.values = { 'x-forwarded-for': '9.9.9.9, 198.51.100.4' };
    await registerAccount({ data: input });
    expect(mock.rpc).toHaveBeenCalledWith('allow_signup', { p_caller: '198.51.100.4' });
  });
  it('still counts callers with no address in one shared group', async () => {
    headers.values = {};
    await registerAccount({ data: input });
    expect(mock.rpc).toHaveBeenCalledWith('allow_signup', { p_caller: '' });
  });
  it('removes the account when its name and phone could not be saved', async () => {
    mock.upsert.mockResolvedValue({ error: { message: 'down' } });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await registerAccount({ data: input })).toMatchObject({ ok: false });
    expect(mock.deleteUser).toHaveBeenCalledWith('user-1');
  });
});
