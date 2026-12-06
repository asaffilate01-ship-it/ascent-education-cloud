import {describe,it,expect} from 'vitest';
import {awsStreamingUserId,approvedStreamOrigin,safeStreamLink,fleetFitsSession,streamReceipt,validLabLaunchResponse} from '../../supabase/functions/_shared/managed-lab-launch';
import {readFileSync} from 'node:fs';
const id='11111111-1111-4111-8111-111111111111',origin='https://stream.example.test',now=Date.parse('2026-12-01T12:00:00Z');
const fleet={Name:'centre-fleet',State:'RUNNING',MaxUserDurationInSeconds:3600,IdleDisconnectTimeoutInSeconds:900,DisconnectTimeoutInSeconds:120};
describe('managed AWS launch safety',()=>{
 it('retains the complete learner UUID within AWS 32-character limit',()=>{expect(awsStreamingUserId(id)).toBe('11111111111141118111111111111111');expect(awsStreamingUserId(id.slice(0,-1)+'2')).not.toBe(awsStreamingUserId(id));expect(()=>awsStreamingUserId('other')).toThrow();});
 it('requires the approved HTTPS origin and a bounded actual provider expiry',()=>{
  expect(approvedStreamOrigin(origin)).toBe(origin);
  for(const u of ['http://stream.example.test','https://user:pw@stream.example.test','https://stream.example.test/path','https://stream.example.test?secret=1'])expect(()=>approvedStreamOrigin(u)).toThrow();
  expect(safeStreamLink(origin+'/launch?token=test',origin)).toBe(origin+'/launch?token=test');
  expect(()=>safeStreamLink('https://stream.example.test.evil.test',origin)).toThrow();
  expect(streamReceipt(origin+'/launch',new Date(now+60000),origin,now).validitySeconds).toBe(60);
  for(const expiry of [undefined,new Date(now-1),new Date(now+90000)])expect(()=>streamReceipt(origin+'/launch',expiry,origin,now)).toThrow();
 });
 it('blocks unsafe fleet settings, insufficient remaining time and stopped fleets',()=>{
  const end=new Date(now+80*60000).toISOString();expect(fleetFitsSession(fleet,'centre-fleet',60,end,now)).toBe(true);
  for(const f of [{...fleet,State:'STOPPED'},{...fleet,IdleDisconnectTimeoutInSeconds:0},{...fleet,MaxUserDurationInSeconds:7200},{...fleet,DisconnectTimeoutInSeconds:600},{...fleet,Name:'other'}])expect(fleetFitsSession(f,'centre-fleet',60,end,now)).toBe(false);
  expect(fleetFitsSession(fleet,'centre-fleet',60,new Date(now+3600000).toISOString(),now)).toBe(false);
 });
 it('rejects unknown receipts, expired URLs and wrong owned session IDs',()=>{
  const receipt={url:origin+'/launch',sessionId:id,status:'launch_url_issued',validitySeconds:50};
  expect(validLabLaunchResponse(receipt,id)).toEqual(receipt);
  for(const v of [{...receipt,validitySeconds:0},{...receipt,validitySeconds:61},{...receipt,status:'ready'},{...receipt,url:'javascript:alert(1)'}])expect(()=>validLabLaunchResponse(v,id)).toThrow();
  expect(()=>validLabLaunchResponse(receipt,id.slice(0,-1)+'2')).toThrow();
 });
 it('does not reserve a second workspace during relaunch and requires a guarded save receipt',()=>{
  const s=readFileSync('supabase/functions/unipathway-aws-lab-gateway/index.ts','utf8');
  expect((s.match(/'request_unipathway_managed_lab'/g)||[]).length).toBe(1);
  expect(s).toContain(".is('stop_requested_at',null)");
  expect(s).toContain("confirmed?.id!==session.id");
  expect(s.indexOf('DescribeFleetsCommand({')).toBeLessThan(s.indexOf('new CreateStreamingURLCommand'));
 });
});
