import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { BusinessSettingsForm } from '@/features/business/business-settings-form';
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
afterEach(cleanup);
it('preserves values in collapsed settings when saving general information', async () => {
 const save=vi.fn().mockResolvedValue(undefined);
 render(<BusinessSettingsForm row={{id:'settings',business_name:'Negocio de prueba',timezone:'America/Bogota',requires_deposit:true,deposit_percentage:40,hold_minutes:90,buffer_minutes:20,nequi_number:'3001234567',cancellation_policy:'Avisar antes'}} busy={false} onSave={save}/>);
 fireEvent.change(screen.getByLabelText('Nombre del negocio'),{target:{value:'Nombre actualizado'}});
 fireEvent.click(screen.getByRole('button',{name:'Guardar configuración'}));
 await waitFor(()=>expect(save).toHaveBeenCalledWith('settings',expect.objectContaining({business_name:'Nombre actualizado',deposit_percentage:40,hold_minutes:90,buffer_minutes:20,nequi_number:'3001234567',cancellation_policy:'Avisar antes'})));
});
