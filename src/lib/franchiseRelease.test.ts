import {afterEach,describe,expect,it,vi} from 'vitest';
import {franchiseManagementEnabled} from './franchiseRelease';
afterEach(()=>vi.unstubAllEnvs());
describe('franchise release gate',()=>{
 it('is closed on absent, false and invalid flag values',()=>{for(const v of [undefined,'false','1','TRUE']){vi.stubEnv('VITE_UNIPATHWAY_FRANCHISE_MANAGEMENT_ENABLED',v);expect(franchiseManagementEnabled()).toBe(false)}});
 it('requires explicit true',()=>{vi.stubEnv('VITE_UNIPATHWAY_FRANCHISE_MANAGEMENT_ENABLED','true');expect(franchiseManagementEnabled()).toBe(true)});
});
