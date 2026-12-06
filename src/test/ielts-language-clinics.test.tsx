import {afterEach,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import IELTSLanguageClinics from '@/components/ielts/IELTSLanguageClinics';
import {grammarDrills,grammarResult,pronunciationDrills,localEnglishVoices} from '@/lib/ieltsLanguageClinics';
afterEach(cleanup);
it('has original unique questions and counts only attempted answers',()=>{
 expect(grammarDrills).toHaveLength(12);expect(new Set(grammarDrills.map(d=>d.id)).size).toBe(12);
 expect(pronunciationDrills).toHaveLength(6);expect(grammarDrills.every(d=>d.options.includes(d.correct))).toBe(true);
 expect(grammarResult({[grammarDrills[0].id]:grammarDrills[0].correct})).toEqual({attempted:1,correct:1,total:12});
 expect(localEnglishVoices([{localService:true,lang:'en-GB'},{localService:false,lang:'en-GB'},{localService:true,lang:'de-DE'}])).toEqual([{localService:true,lang:'en-GB'}]);
});
it('shows local grammar feedback, reset and pronunciation self-review without a provider',()=>{
 render(<IELTSLanguageClinics week={1}/>);
 fireEvent.click(screen.getByText('Grammar and pronunciation clinics'));
 fireEvent.click(screen.getByRole('radio',{name:'has'}));expect(screen.getByText('Correct')).toBeInTheDocument();
 expect(screen.getByText(/1 correct · 1 attempted/)).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Reset practice'}));
 expect(screen.getByText(/0 correct · 0 attempted/)).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Pronunciation'}));
 expect(screen.getByRole('button',{name:'Listen using device voice'})).toBeDisabled();
 const group=screen.getByRole('group',{name:'My practice checklist'});const first=within(group).getAllByRole('checkbox')[0];fireEvent.click(first);expect(first).toBeChecked();
 expect(screen.getByText(/does not access your microphone/)).toBeInTheDocument();
});
