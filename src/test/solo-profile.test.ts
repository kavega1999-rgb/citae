import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => ({ middleware: () => ({
    handler: () => vi.fn(),
    inputValidator: (schema: { parse: (v: unknown) => unknown }) => ({ handler: (fn: (input: unknown) => unknown) => (input: { data: unknown }) => fn({ data: schema.parse(input.data), context: { supabase: mocks } }) }),
  }) }),
}));
import { saveProfessional } from '@/features/business/profile.functions';
beforeEach(() => vi.resetAllMocks());
it('preserves automatic service assignments when editing an independent profile', async () => {
  mocks.rpc.mockResolvedValue({data:'11111111-1111-4111-8111-111111111111',error:null});
  const business = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), single: vi.fn().mockResolvedValue({data:{agenda_mode:'solo'},error:null}) };
  const pro = { update: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), single: vi.fn().mockResolvedValue({data:{id:'22222222-2222-4222-8222-222222222222'},error:null}) };
  mocks.from.mockImplementation((table: string) => table === 'businesses' ? business : pro);
  await saveProfessional({data:{id:'22222222-2222-4222-8222-222222222222',full_name:'Profesional de prueba',specialty:null,photo_path:null,is_active:true,display_order:4,service_ids:[]}});
  expect(mocks.from).not.toHaveBeenCalledWith('professional_services');
  expect(pro.update).toHaveBeenCalledWith(expect.objectContaining({display_order:4}));
});