import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,render,screen,fireEvent,waitFor} from '@testing-library/react';
import {CameraMicCheck} from '@/pages/labs/ClassroomScreenSetup';
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals()});
it('releases the first preview before using the selected input and stops on page exit',async()=>{
 const stop=vi.fn();
 const stream={getTracks:()=>[{stop,addEventListener:vi.fn()}]};
 const getUserMedia=vi.fn().mockResolvedValue(stream);
 vi.stubGlobal('navigator',{mediaDevices:{getUserMedia,enumerateDevices:async()=>[{kind:'videoinput',deviceId:'usb',label:'Room camera'}]}});
 vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue();
 vi.stubGlobal('AudioContext',class{
   createAnalyser(){return {fftSize:1,getByteTimeDomainData:vi.fn()}}
   createMediaStreamSource(){return {connect:vi.fn()}}
   async close(){}
 });
 render(<CameraMicCheck/>);
 fireEvent.click(screen.getByText('Test camera and microphones'));
 fireEvent.change(await screen.findByLabelText('Camera'),{target:{value:'usb'}});
 expect(stop).toHaveBeenCalledTimes(1);
 fireEvent.click(screen.getByText('Test camera and microphones'));
 await waitFor(()=>expect(screen.getByRole('meter')).toBeVisible());
 expect(getUserMedia).toHaveBeenLastCalledWith({video:{deviceId:{exact:'usb'}},audio:true});
 fireEvent(window,new Event('pagehide'));
 expect(stop).toHaveBeenCalledTimes(2);
 expect(screen.queryByRole('meter')).toBeNull();
});
