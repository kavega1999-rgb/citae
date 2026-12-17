import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ admin: true, userRpc: vi.fn(), rpc: vi.fn(), deleteUser: vi.fn(), updateUserById: vi.fn(), otherAdmin: vi.fn(), list: vi.fn(), remove: vi.fn() }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: {
  rpc: mock.rpc, auth: { admin: { deleteUser: mock.deleteUser, updateUserById: mock.updateUserById } },
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mock.otherAdmin }) }) }),
  storage: { from: (bucket: string) => ({ list: mock.list, remove: (paths: string[]) => mock.remove(bucket, paths) }) },
} }));
vi.mock('@tanstack/react-start', () => {
  const builder = (schema?: { parse: (v: unknown) => unknown }) => ({
    middleware: () => builder(schema),
    inputValidator: (s: { parse: (v: unknown) => unknown }) => builder(s),
    handler: (fn: (v: { data: unknown; context: unknown }) => unknown) => async (input?: { data: unknown }) => fn({ data: schema ? schema.parse(input?.data) : undefined, context: { userId: 'owner-1', supabase: { rpc: mock.userRpc } } }),
  });
  return { createServerFn: () => builder() };
});
import { deleteAccount, setAccountPassword } from '@/features/platform/platform.functions';
import { confirmsDeletion } from '@/features/platform/account-actions';

const target = '4f35c2ea-d77f-4de0-9054-fbffdcd8bd77', business = '313ab4f0-8e65-497a-9ccf-b4ed282f208e';
beforeEach(() => {
  vi.resetAllMocks();
  mock.userRpc.mockResolvedValue({ data: true, error: null });
  mock.rpc.mockResolvedValue({ data: { businesses: [business], proofs: ['appointment-1/proof.png'] }, error: null });
  mock.list.mockResolvedValue({ data: [], error: null });
  mock.deleteUser.mockResolvedValue({ error: null });
  mock.updateUserById.mockResolvedValue({ error: null });
  mock.otherAdmin.mockResolvedValue({ data: null, error: null });
});

describe('platform owner manages accounts', () => {
  it('deletes the account together with its businesses', async () => {
    expect(await deleteAccount({ data: { user_id: target } })).toBe(true);
    expect(mock.rpc).toHaveBeenCalledWith('platform_delete_account_data', { p_actor: 'owner-1', p_user_id: target });
    expect(mock.deleteUser).toHaveBeenCalledWith(target);
  });
  it('removes the stored deposit proofs of the deleted businesses', async () => {
    await deleteAccount({ data: { user_id: target } });
    expect(mock.remove).toHaveBeenCalledWith('payment-proofs', ['appointment-1/proof.png']);
  });
  it('removes the logos and photos of the deleted businesses', async () => {
    mock.list.mockResolvedValue({ data: [{ id: 'f1', name: 'logo.png' }], error: null });
    await deleteAccount({ data: { user_id: target } });
    expect(mock.remove).toHaveBeenCalledWith('business-media', [`${business}/logo.png`]);
  });
  it('deletes nothing for someone who is not the platform owner', async () => {
    mock.userRpc.mockResolvedValue({ data: false, error: null });
    await expect(deleteAccount({ data: { user_id: target } })).rejects.toThrow();
    expect(mock.rpc).not.toHaveBeenCalled();
    expect(mock.deleteUser).not.toHaveBeenCalled();
  });
  it('keeps the account when its data could not be removed', async () => {
    mock.rpc.mockResolvedValue({ data: null, error: { message: 'No puedes eliminar tu propia cuenta.' } });
    await expect(deleteAccount({ data: { user_id: target } })).rejects.toThrow('No puedes eliminar tu propia cuenta.');
    expect(mock.deleteUser).not.toHaveBeenCalled();
  });
  it('asks for the account email typed exactly before deleting', () => {
    expect(confirmsDeletion(' Ana@Correo.com ', 'ana@correo.com')).toBe(true);
    expect(confirmsDeletion('ana@correo', 'ana@correo.com')).toBe(false);
    expect(confirmsDeletion('', '')).toBe(false);
  });
  it('sets a new password of at least 8 characters', async () => {
    expect(await setAccountPassword({ data: { user_id: target, password: 'nueva-clave-1' } })).toBe(true);
    expect(mock.updateUserById).toHaveBeenCalledWith(target, { password: 'nueva-clave-1' });
    await expect(setAccountPassword({ data: { user_id: target, password: 'corta' } })).rejects.toThrow();
  });
  it('changes no password for someone who is not the platform owner', async () => {
    mock.userRpc.mockResolvedValue({ data: false, error: null });
    await expect(setAccountPassword({ data: { user_id: target, password: 'nueva-clave-1' } })).rejects.toThrow();
    expect(mock.updateUserById).not.toHaveBeenCalled();
  });
  it('never changes the password of another platform owner', async () => {
    mock.otherAdmin.mockResolvedValue({ data: { user_id: target }, error: null });
    await expect(setAccountPassword({ data: { user_id: target, password: 'nueva-clave-1' } })).rejects.toThrow();
    expect(mock.updateUserById).not.toHaveBeenCalled();
  });
});
