import {it,expect} from 'vitest';
import {intakeMetrics} from '../pages/marketing/IntakePlanner';
it('keeps paid seats distinct from enquiries and bookings',()=>{
 expect(intakeMetrics(['60000','240','120','72','24'])).toEqual({cost:'PKR 2,500',attendance:'60.0%',conversion:'10.0%'});
 expect(intakeMetrics(['0','0','0','0','0'])).toEqual({cost:'—',attendance:'—',conversion:'—'});
 for(const invalid of ['-1','1.2','','21','5e2']) expect(intakeMetrics(['0','20','20','20',invalid])).toBeNull();
});
