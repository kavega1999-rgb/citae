import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DeleteAppointmentButton } from '@/features/admin/delete-appointment-button';

const { remove } = vi.hoisted(() => ({ remove: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: () => remove }));
vi.mock('@/features/admin/admin.functions', () => ({ deleteAppointment: vi.fn() }));

afterEach(cleanup);
beforeEach(() => { remove.mockReset(); });
function openDialog() {
 const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
 const invalidate = vi.spyOn(client, 'invalidateQueries');
 render(<QueryClientProvider client={client}><DeleteAppointmentButton id="appointment-1" clientName="Cliente de prueba" date="21 de diciembre, 9:00 a. m." /></QueryClientProvider>);
 fireEvent.click(screen.getByRole('button', { name: 'Eliminar cita' }));
 return invalidate;
}

describe('permanent appointment deletion', () => {
 it('requires ELIMINAR before deleting the selected appointment and refreshes the agenda', async () => {
  remove.mockResolvedValue({ proofsRemoved: true });
  const invalidate = openDialog();
  const confirm = screen.getByRole('button', { name: 'Eliminar definitivamente' });
  expect(confirm).toBeDisabled();
  fireEvent.click(confirm);
  expect(remove).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole('textbox', { name: 'Escribe ELIMINAR para confirmar' }), { target: { value: 'ELIMINAR' } });
  expect(confirm).toBeEnabled();
  fireEvent.click(confirm);
  await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
  expect(remove.mock.calls[0]?.[0]).toEqual({ data: { id: 'appointment-1' } });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['admin-data'] });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['available-slots'] });
 });
 it('keeps the dialog open when the server rejects deletion', async () => {
  remove.mockRejectedValue(new Error('No se pudo eliminar la cita.'));
  const invalidate = openDialog();
  fireEvent.change(screen.getByRole('textbox', { name: 'Escribe ELIMINAR para confirmar' }), { target: { value: 'ELIMINAR' } });
  fireEvent.click(screen.getByRole('button', { name: 'Eliminar definitivamente' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo eliminar la cita.');
  expect(screen.getByRole('dialog')).toBeVisible();
  expect(invalidate).not.toHaveBeenCalled();
 });
 it('returns without deleting when the owner cancels the dialog', () => {
  openDialog();
  fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(remove).not.toHaveBeenCalled();
 });
});