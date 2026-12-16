import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { BusinessSettingsForm } from '@/features/business/business-settings-form';
import { configuredPaymentMethods, type PublicBookingSettings } from '@/components/booking-business-settings';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn() } }));
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
afterEach(cleanup);
const row = { id: 'settings', business_name: 'Negocio de prueba', timezone: 'America/Bogota', requires_deposit: true, deposit_percentage: 30, hold_minutes: 60, buffer_minutes: 15, nequi_number: '3001234567' };
const pick = (name: string) => fireEvent.click(screen.getByRole('switch', { name: `Recibir por ${name}` }));
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Guardar configuración' }));

it('lets the owner activate several deposit methods, including the Bre-B key', async () => {
  const save = vi.fn().mockResolvedValue(undefined);
  render(<BusinessSettingsForm row={row} busy={false} onSave={save} />);
  expect(screen.queryByLabelText('Llave Bre-B')).toBeNull();
  pick('Llave Bre-B');
  fireEvent.change(screen.getByLabelText('Llave Bre-B'), { target: { value: '@negocio' } });
  submit();
  await waitFor(() => expect(save).toHaveBeenCalledWith('settings', expect.objectContaining({ nequi_number: '3001234567', breb_key: '@negocio', daviplata_number: null, account_number: null })));
});
it('clears a method the owner switches off', async () => {
  const save = vi.fn().mockResolvedValue(undefined);
  render(<BusinessSettingsForm row={{ ...row, breb_key: '@negocio' }} busy={false} onSave={save} />);
  pick('Nequi');
  submit();
  await waitFor(() => expect(save).toHaveBeenCalledWith('settings', expect.objectContaining({ nequi_number: null, breb_key: '@negocio' })));
});
it('does not save a deposit without any payment method', () => {
  const save = vi.fn();
  render(<BusinessSettingsForm row={row} busy={false} onSave={save} />);
  pick('Nequi');
  submit();
  expect(save).not.toHaveBeenCalled();
  expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
});
it('offers the Bre-B key to clients when the business set it', () => {
  const settings = { nequi_number: null, daviplata_number: null, bank_name: null, account_number: null, account_type: null, account_holder: null, breb_key: '@negocio' } as PublicBookingSettings;
  expect(configuredPaymentMethods(settings)).toEqual([{ id: 'breb', name: 'Llave Bre-B', details: ['@negocio'], copy: '@negocio' }]);
});
