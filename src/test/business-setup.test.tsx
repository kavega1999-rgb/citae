import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
vi.mock('@tanstack/react-router', () => ({ Link: ({ to, search = {}, children }: { to: string; search?: Record<string, unknown>; children: ReactNode }) => <a href={`${to}?${new URLSearchParams(Object.entries(search).map(([k,v]) => [k,String(v)]))}`}>{children}</a> }));
import { BusinessSetupHeader, BusinessSetupFooter, SETUP_STEPS, setupStep } from '@/features/business/business-setup';
afterEach(cleanup);
it('follows the requested setup order', () => {
  expect(SETUP_STEPS.map(s => s.key)).toEqual(['datos', 'identidad', 'horarios', 'profesionales', 'servicios']);
});
it('advances from colors to hours and returns to information', () => {
  render(<BusinessSetupFooter topic="identidad" />);
  expect(screen.getByRole('link', { name: /Continuar/ }).getAttribute('href')).toContain('tema=horarios');
  expect(screen.getByRole('link', { name: /Anterior/ }).getAttribute('href')).toContain('tema=datos');
});
it('finishes at services without reporting the business ready for booking', () => {
  render(<BusinessSetupFooter topic="servicios" />);
  expect(screen.getByRole('link', { name: /Terminar recorrido/ }).getAttribute('href')).not.toContain('guia');
  expect(screen.queryByRole('link', { name: /Continuar/ })).toBeNull();
});
it('falls back to information for an unknown topic', () => {
  expect(setupStep('invalid')).toBe(0);
});
it('exits services into the regular services screen', () => {
  render(<BusinessSetupHeader topic="servicios" />);
  expect(screen.getByRole('link', { name: 'Salir de la guía' }).getAttribute('href')).toBe('/servicios?');
});