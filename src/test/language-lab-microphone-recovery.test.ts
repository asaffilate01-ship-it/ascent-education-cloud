import {afterEach,describe,expect,it,vi} from 'vitest';
import {act,cleanup,renderHook,waitFor} from '@testing-library/react';
import {microphoneFailureMessage,microphoneInputs,useRecorder} from '@/lib/labs/speech';

const device=(deviceId:string,kind:MediaDeviceKind='audioinput'):MediaDeviceInfo=>({deviceId,kind,label:'Device '+deviceId,groupId:'local-group',toJSON:()=>({})});
const original=Object.getOwnPropertyDescriptor(navigator,'mediaDevices');
const install=(media:object)=>Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:media});
afterEach(()=>{
 cleanup();
 if(original)Object.defineProperty(navigator,'mediaDevices',original);
 else Reflect.deleteProperty(navigator,'mediaDevices');
});
describe('microphone input recovery',()=>{
 it('keeps only distinct explicitly selectable input IDs',()=>{
  expect(microphoneInputs([device('default'),device(''),device('headset'),device('headset'),device('camera','videoinput'),device('second')]).map(d=>d.deviceId)).toEqual(['headset','second']);
 });
 it('distinguishes unavailable hardware, blocked permissions, busy hardware and unknown failures',()=>{
  expect(microphoneFailureMessage({name:'OverconstrainedError'},true)).toContain('selected microphone is not available');
  expect(microphoneFailureMessage({name:'NotFoundError'},false)).toContain('No usable microphone');
  expect(microphoneFailureMessage({name:'NotAllowedError'},true)).toContain('permission');
  expect(microphoneFailureMessage({name:'NotReadableError'},false)).toContain('Close other apps');
  expect(microphoneFailureMessage(new Error('private information'),false)).not.toContain('private information');
 });
 it('rejects stale enumeration and never changes the explicitly selected microphone',async()=>{
  let resolveOld!:(rows:MediaDeviceInfo[])=>void;
  const enumerateDevices=vi.fn().mockReturnValueOnce(new Promise<MediaDeviceInfo[]>(resolve=>{resolveOld=resolve;})).mockResolvedValueOnce([device('new')]);
  install({enumerateDevices,addEventListener:vi.fn(),removeEventListener:vi.fn()});
  const {result}=renderHook(()=>useRecorder());
  act(()=>result.current.setDeviceId('selected'));
  await act(async()=>{await result.current.refreshDevices();});
  expect(result.current.devices.map(d=>d.deviceId)).toEqual(['new']);
  await act(async()=>{resolveOld([device('old')]);});
  expect(result.current.devices.map(d=>d.deviceId)).toEqual(['new']);
  expect(result.current.deviceId).toBe('selected');
 });
 it('reports device listing failure without changing selection or requesting recording',async()=>{
  const getUserMedia=vi.fn();
  install({enumerateDevices:vi.fn().mockRejectedValue(new Error('not supported')),getUserMedia});
  const {result}=renderHook(()=>useRecorder());
  await waitFor(()=>expect(result.current.deviceListState).toBe('unavailable'));
  expect(result.current.devices).toEqual([]);
  expect(getUserMedia).not.toHaveBeenCalled();
 });
});
