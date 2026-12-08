import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import AudioReadinessCheck from '@/components/labs/AudioReadinessCheck';
import {isPublicMobilePath,activeDashboardTab} from '@/lib/mobileTabRoutes';
const original=Object.getOwnPropertyDescriptor(navigator,'mediaDevices');
function media(getUserMedia:ReturnType<typeof vi.fn>){
 Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia}});
}
afterEach(()=>{cleanup();if(original)Object.defineProperty(navigator,'mediaDevices',original);else Reflect.deleteProperty(navigator,'mediaDevices');vi.restoreAllMocks();});
it('does not open a microphone automatically and stops the stream after checking',async()=>{
 const stop=vi.fn(),track={readyState:'live',stop};
 const getUserMedia=vi.fn().mockResolvedValue({getTracks:()=>[track],getAudioTracks:()=>[track]});
 media(getUserMedia);render(<AudioReadinessCheck/>);
 expect(getUserMedia).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Check microphone'}));
 await screen.findByText('Microphone opened successfully and has been released.');
 expect(getUserMedia).toHaveBeenCalledWith({audio:true,video:false});
 expect(stop).toHaveBeenCalledTimes(1);
});
it('reports denied access rather than claiming readiness',async()=>{
 media(vi.fn().mockRejectedValue(Object.assign(Error('denied'),{name:'NotAllowedError'})));
 render(<AudioReadinessCheck/>);fireEvent.click(screen.getByRole('button',{name:'Check microphone'}));
 await screen.findByText(/Microphone access was not allowed/);
 expect(screen.queryByText(/opened successfully/)).toBeNull();
});
it('releases a late microphone stream after cancelling or leaving',async()=>{
 const stop=vi.fn(),track={readyState:'live',stop};
 let finish!:(value:unknown)=>void;
 media(vi.fn().mockReturnValue(new Promise(resolve=>{finish=resolve;})));
 const view=render(<AudioReadinessCheck/>);fireEvent.click(screen.getByRole('button',{name:'Check microphone'}));
 fireEvent.click(screen.getByRole('button',{name:'Cancel microphone check'}));view.unmount();
 finish({getTracks:()=>[track],getAudioTracks:()=>[track]});
 await waitFor(()=>expect(stop).toHaveBeenCalledTimes(1));
});
it('classifies public jobs and teaching paths separately from private dashboards',()=>{
 expect(isPublicMobilePath('/jobs')).toBe(true);expect(isPublicMobilePath('/teach-with-us')).toBe(true);
 expect(isPublicMobilePath('/student/opportunities')).toBe(false);expect(isPublicMobilePath('/classroom/media')).toBe(false);
 expect(activeDashboardTab('student',['/student','/student/courses'],'/student/trading-lab')).toBe('/student/courses');
 expect(activeDashboardTab('lecturer',['/lecturer','/lecturer/classroom'],'/classroom/media')).toBe('/lecturer/classroom');
});
