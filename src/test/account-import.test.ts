import {expect,it} from 'vitest';
import {parseAccountCsv} from '@/lib/accountImport';
it('parses quoted names and normalises emails',()=>{
 expect(parseAccountCsv('\uFEFFemail,full_name,role\r\nUSER@example.com,"Saleem, Amer",lecturer')).toEqual([{email:'user@example.com',fullName:'Saleem, Amer',role:'lecturer'}]);
});
it('rejects privilege escalation, duplicates and invalid batches before invitations',()=>{
 for(const text of ['email,full_name,role\na@b.com,Admin,superadmin','email,full_name,role\na@b.com,Admin,centre_director','email,full_name,role\na@b.com,Person,lecturer\nA@B.COM,Again,lecturer','email,full_name,role\na@b.com,"Person,lecturer','email,full_name,role','email,name,role\na@b.com,Person,lecturer'])expect(()=>parseAccountCsv(text)).toThrow();
 expect(()=>parseAccountCsv('email,full_name,role\n'+Array.from({length:51},(_,i)=>`a${i}@b.com,Person,lecturer`).join('\n'))).toThrow();
});
it.each(['student','parent_guardian','agent'])('rejects non-staff role %s before starting any import',role=>{
 expect(()=>parseAccountCsv('email,full_name,role\na@b.com,Staff,lecturer\nc@d.com,Person,'+role)).toThrow(/row 3/);
});
