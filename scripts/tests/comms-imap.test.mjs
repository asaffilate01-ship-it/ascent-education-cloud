import {test} from 'node:test';import assert from 'node:assert/strict';import {hostedMailConfig,imapEnvelope,smtpMessage} from '../lib/comms-imap.mjs';
test('hosted connector requires TLS and an explicitly matching institutional mailbox',()=>{const c={address:'staff@unipathway.pk',imapHost:'mail.example.com',smtpHost:'mail.example.com',user:'staff@unipathway.pk',password:'test',smtpPort:587};const r=hostedMailConfig(c,c.address);assert.equal(r.imap.secure,true);assert.equal(r.smtp.requireTLS,true);assert.equal(r.smtp.disableFileAccess,true);assert.throws(()=>hostedMailConfig(c,'other@unipathway.pk'));assert.throws(()=>hostedMailConfig({...c,smtpPort:25},c.address));});
test('IMAP threading uses original references and safely extracts text and addresses',()=>{const r=imapEnvelope({messageId:'<reply@example.com>',references:['<root@unipathway.pk>'],from:{value:[{address:'student@example.com'}]},text:'Hello',date:new Date('2026-10-26T09:00:00Z')},{id:'box',address:'staff@unipathway.pk'},'fallback');assert.equal(r.p_conversation,'<root@unipathway.pk>');assert.equal(r.p_direction,'inbound');assert.equal(r.p_body,'Hello');});
test('SMTP creates stable institutional Message-ID and reply references',()=>{const result=smtpMessage({mailbox:{address:'staff@unipathway.pk'},message:{id:'uuid',from_address:'staff@unipathway.pk',to_addresses:['student@example.com'],body_text:'Hello'},subject:'Course',references:'<root@unipathway.pk>'});assert.equal(result.messageId,'<uuid@unipathway.pk>');assert.equal(result.inReplyTo,'<root@unipathway.pk>');assert.equal(result.disableUrlAccess,true);assert.equal(result.replyTo,'staff@unipathway.pk');});
test('real mail composition/parser round trip retains thread headers and plaintext',async()=>{const {default:nodemailer}=await import('nodemailer');const {simpleParser}=await import('mailparser');const transport=nodemailer.createTransport({streamTransport:true,buffer:true,newline:'unix'});const info=await transport.sendMail(smtpMessage({mailbox:{address:'staff@unipathway.pk'},message:{id:'123',from_address:'staff@unipathway.pk',to_addresses:['student@unipathway.pk'],body_text:'Please bring your coursework.'},subject:'Class preparation',references:'<root@unipathway.pk>'}));const parsed=await simpleParser(info.message);assert.equal(parsed.messageId,'<123@unipathway.pk>');assert.equal(parsed.inReplyTo,'<root@unipathway.pk>');assert.match(parsed.text,/coursework/);assert.equal(parsed.replyTo.value[0].address,'staff@unipathway.pk');});
import {verifyHostedAccess,selectedFolders} from '../lib/comms-imap.mjs';
test('check hosted credentials and folder access without fetching or sending',async()=>{
 const folders=['INBOX','Sent','Archive'].map(path=>({path,flags:new Set()}));
 assert.equal(selectedFolders(folders).length,3);
 assert.throws(()=>selectedFolders(folders,['Missing']));
 assert.throws(()=>selectedFolders(folders,[]));
 const settings={address:'admissions@unipathway.pk',imapHost:'imap.example.invalid',smtpHost:'smtp.example.invalid',user:'example',password:'synthetic',folders:['INBOX']};
 const calls=[];
 const client=()=>({on(){},async connect(){calls.push('login')},async list(){return folders},async logout(){calls.push('logout')}});
 const transport=()=>({async verify(){calls.push('verify')},close(){calls.push('close')}});
 assert.deepEqual(await verifyHostedAccess(settings,settings.address,client,transport),{folders:1,smtp:false});
 assert.deepEqual(calls,['login','logout']);
 await verifyHostedAccess(settings,settings.address,client,transport,true);
 assert.deepEqual(calls.slice(2),['login','verify','close','logout']);
});

import { mailboxPlan } from '../lib/domain-mail.mjs';
test('Fasthosts pins both TLS endpoints and uses the full address', () => {
  const account = {
    provider: 'fasthosts', address: 'staff@unipathway.pk',
    password: 'synthetic', owner: null,
    folders: { INBOX: 'inbound', Sent: 'outbound' },
  };
  const { imap, smtp } = hostedMailConfig(account, account.address);
  assert.deepEqual(mailboxPlan(account), imap);
  assert.equal(imap.host, 'mail.livemail.co.uk');
  assert.equal(imap.port, 993);
  assert.equal(smtp.host, 'smtp.livemail.co.uk');
  assert.equal(smtp.port, 465);
  for (const endpoint of [imap, smtp]) {
    assert.equal(endpoint.auth.user, account.address);
    assert.equal(endpoint.secure, true);
    assert.equal(endpoint.tls.rejectUnauthorized, true);
  }
  for (const override of [{imapHost:'example.invalid'}, {smtpHost:'example.invalid'},
    {user:'other'}, {smtpPort:25}, {provider:'unknown'}]) {
    assert.throws(() => hostedMailConfig({...account,...override},account.address));
    assert.throws(() => mailboxPlan({...account,...override}));
  }
});

import {workerStep} from '../cloud-mail.mjs';
test('cloud setup is separate from recurring mail capture', () => {
  assert.deepEqual(workerStep('check'), ['scripts/check-domain-mail.mjs']);
  assert.deepEqual(workerStep('initialise'), ['scripts/domain-mail-worker.mjs','--initialise']);
  assert.deepEqual(workerStep('run'), ['scripts/domain-mail-worker.mjs']);
  assert.throws(() => workerStep('send'));
});
test('HTML-only school enquiries yield readable text with the locked parser', async()=>{
 const {simpleParser}=await import('mailparser');
 const message=await simpleParser([
  'From: Example <learner@example.invalid>','Subject: Synthetic enquiry',
  'Content-Type: text/html; charset=utf-8','',
  '<div><strong>Course</strong> information<br>Technology &amp; Business</div>'
 ].join('\r\n'),{skipHtmlToText:false,skipTextToHtml:true,skipImageLinks:true});
 assert.match(message.text,/Course information\s+Technology & Business/);
});
