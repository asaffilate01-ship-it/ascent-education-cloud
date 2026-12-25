import {test,expect} from '@playwright/test';
test.describe.configure({retries:0});
test('home hero plays locally, pauses and keeps course and support choices accessible',async({context,page})=>{
 await context.route('https://unipathway-browser-ci.invalid/**',route=>route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:'[]'}));
 await page.emulateMedia({reducedMotion:'no-preference'});await page.goto('/');
 const consent=page.getByRole('dialog',{name:'Cookie preferences'});if(await consent.isVisible())await consent.getByRole('button',{name:'Reject all'}).click();
 const video=page.locator('main video');
 await expect.poll(()=>video.evaluate((v:HTMLVideoElement)=>v.readyState)).toBeGreaterThanOrEqual(2);
 await expect.poll(()=>video.evaluate((v:HTMLVideoElement)=>v.currentTime)).toBeGreaterThan(0);
 expect(await video.evaluate((v:HTMLVideoElement)=>v.muted&&v.loop&&v.playsInline)).toBe(true);
 await page.getByRole('button',{name:'Pause background animation'}).click();
 await expect.poll(()=>video.evaluate((v:HTMLVideoElement)=>v.paused)).toBe(true);
 await page.getByRole('button',{name:'Play background animation'}).click();
 await expect.poll(()=>video.evaluate((v:HTMLVideoElement)=>v.paused)).toBe(false);
 await expect(page.getByRole('link',{name:'Plan your application',exact:true})).toHaveAttribute('href','/apply');
 await expect(page.getByRole('navigation',{name:'Learning and student support'}).getByRole('link',{name:'Student portal',exact:true})).toHaveAttribute('href','/login');
 await page.getByRole('link',{name:'Find your course',exact:true}).click();
 await expect(page.getByLabel("Search courses and tuition")).toBeVisible();
 await page.getByLabel("Search courses and tuition").fill("sewing");
 await expect(page.getByRole("heading",{name:"Art, crafts & sewing",exact:true})).toBeVisible();
 await page.goBack();
 await expect(page.getByLabel('Search learning areas')).toBeVisible();
 await page.getByLabel('Search learning areas').fill('sewing');
 await expect(page.getByRole('heading',{name:'Art, Crafts & Sewing',exact:true})).toBeVisible();
});
test('home keeps a still hero for reduced motion and data saving without requesting video',async({context,page})=>{
 const videos:string[]=[];page.on('request',r=>{if(r.url().endsWith('.mp4'))videos.push(r.url());});
 await context.route('https://unipathway-browser-ci.invalid/**',route=>route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:'[]'}));
 await page.setViewportSize({width:375,height:812});await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');
 await expect(page.getByRole('heading',{level:1})).toContainText('Learn online.');await expect(page.locator('main video')).toHaveCount(0);
 await page.evaluate(()=>{document.documentElement.style.fontSize='24px';});
 for(const viewport of [{width:375,height:812},{width:812,height:375},{width:1440,height:1000}]){
  await page.setViewportSize(viewport);await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 await context.addInitScript(()=>Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:true,addEventListener(){},removeEventListener(){}}}));
 await page.reload();
 await expect(page.getByRole('heading',{level:1})).toContainText('Learn online.');await page.emulateMedia({reducedMotion:'no-preference'});await expect(page.locator('main video')).toHaveCount(0);expect(videos).toEqual([]);
});
test('qualification filters survive shared links, reload and browser navigation with empty-result recovery',async({context,page})=>{
 test.setTimeout(45_000);
 await context.route('https://unipathway-browser-ci.invalid/**',route=>route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:'[]'}));
 await page.setViewportSize({width:375,height:812});await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/qualifications?body=OTHM&subject=Business&q=business&utm_source=synthetic#qualification-results');await expect(page.getByLabel('Search programmes',{exact:true})).toHaveValue('business');
 const consent=page.getByRole('dialog',{name:'Cookie preferences'});if(await consent.isVisible())await consent.getByRole('button',{name:'Reject all'}).click();
 await expect(page.getByRole('combobox',{name:'Subject',exact:true})).toHaveValue('Business');await page.getByRole('button',{name:'Qualifi',exact:true}).click();
 await expect.poll(()=>new URL(page.url()).searchParams.get('body')).toBe('Qualifi');expect(new URL(page.url()).hash).toBe('#qualification-results');for(const [key,value] of [['q','business'],['subject','Business'],['utm_source','synthetic']])expect(new URL(page.url()).searchParams.get(key)).toBe(value);
 await page.reload();await expect(page.getByLabel('Search programmes',{exact:true})).toHaveValue('business');await expect(page.getByRole('button',{name:'Qualifi',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.goBack();await expect(page.getByRole('button',{name:'OTHM',exact:true})).toHaveAttribute('aria-pressed','true');await page.goForward();await expect(page.getByRole('button',{name:'Qualifi',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.getByLabel('Search programmes',{exact:true}).fill('zz-no-qualification');await expect(page.getByText(/No matching qualifications/)).toBeVisible();await page.getByRole('button',{name:'Reset qualification search',exact:true}).click();await expect(page.getByLabel('Search programmes',{exact:true})).toBeFocused();
 expect(new URL(page.url()).searchParams.toString()).toBe('utm_source=synthetic');await expect(page.getByRole('region',{name:'Proposed qualifications',exact:true}).getByRole('article').first()).toBeVisible();
 await page.evaluate(()=>{document.documentElement.classList.add('dark');document.documentElement.style.fontSize='24px';});for(const viewport of [{width:375,height:812},{width:812,height:375},{width:1440,height:1000}]){await page.setViewportSize(viewport);await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth?[]:Array.from(document.querySelectorAll('body *')).filter(el=>el.getBoundingClientRect().right>innerWidth+1&&getComputedStyle(el).visibility!=='hidden').slice(-8).map(el=>({tag:el.tagName,text:el.textContent?.slice(0,90),right:Math.round(el.getBoundingClientRect().right),viewport:innerWidth})))).toEqual([]);}
});

test('students search and page enrolled modules, retain module links and recover from a failed read',async({context,page})=>{
 test.setTimeout(45_000);
 const tenant='00000000-0000-4000-8000-000000000010',user={id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'synthetic-student@unipathway.pk',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
 await context.addInitScript(({user})=>{if(location.origin==='null')return;const token=btoa(JSON.stringify({alg:'HS256',typ:'JWT'}))+'.'+btoa(JSON.stringify({sub:user.id,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600}))+'.synthetic';localStorage.setItem('sb-unipathway-browser-ci-auth-token',JSON.stringify({access_token:token,refresh_token:'synthetic',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,user}));},{user});
 const programmes=Array.from({length:7},(_,i)=>({id:`p${i}`,tenant_id:tenant,title:`Programme ${i}`,awarding_body:'OTHM',level:'5'})),modules=Array.from({length:8},(_,i)=>({id:`m${i}`,tenant_id:tenant,programme_id:'p0',title:`Learning module ${i}`,code:`NET00${i}`,status:i===7?'archived':'active'}));
 const tables:Record<string,any[]>={student_enrolments:programmes.map(p=>({id:`enrol-${p.id}`,tenant_id:tenant,student_id:user.id,programme_id:p.id,status:'active'})),programmes,modules};const reads:{name:string;params:URLSearchParams}[]=[];let failModules=false;
 await context.route('https://unipathway-browser-ci.invalid/**',async route=>{
  const r=route.request(),url=new URL(r.url()),name=url.pathname.split('/').at(-1)||'';let data:any=tables[name]||[];
  if(name==='profiles')data={full_name:'Synthetic learner',tenant_id:tenant};else if(name==='user_roles')data=[{role:'student',tenant_id:tenant}];else if(url.pathname.endsWith('/auth/v1/user'))data=user;
  if(tables[name]){
   reads.push({name,params:url.searchParams});if(name==='modules'&&failModules)return route.fulfill({status:503,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:JSON.stringify({message:'Synthetic unavailable modules'})});
   for(const [key,value] of url.searchParams){if(value.startsWith('eq.'))data=data.filter((row:any)=>String(row[key])===value.slice(3));if(value.startsWith('in.(')){const ids=value.slice(4,-1).split(',');data=data.filter((row:any)=>ids.includes(String(row[key])));}}
   data=data.slice(Number(url.searchParams.get('offset')||0),Number(url.searchParams.get('offset')||0)+Number(url.searchParams.get('limit')||250));
  }
  await route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:JSON.stringify(data)});
 });
 await page.setViewportSize({width:375,height:812});await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/student/courses');await page.getByLabel('Find my course or module',{exact:true}).waitFor();const consent=page.getByRole('dialog',{name:'Cookie preferences'});if(await consent.isVisible())await consent.getByRole('button',{name:'Reject all'}).click();
 expect(reads.find(x=>x.name==='programmes')?.params.get('id')).toBe('in.(p0,p1,p2,p3,p4,p5,p6)');expect(reads.find(x=>x.name==='modules')?.params.get('programme_id')).toBe('in.(p0,p1,p2,p3,p4,p5,p6)');expect(reads.every(x=>x.params.get('tenant_id')===`eq.${tenant}`)).toBe(true);
 await page.getByRole('button',{name:'Next courses',exact:true}).click();await expect(page.getByRole('heading',{name:'Programme 6',exact:true})).toBeVisible();await page.getByLabel('Find my course or module',{exact:true}).fill('NET007');await expect(page.getByRole('link',{name:'Learning module 7',exact:true})).toHaveAttribute('href','/student/module?module=m7');await expect(page.getByText(/Module status: archived/)).toBeVisible();
 await page.getByRole('button',{name:'Clear my course search',exact:true}).click();await expect(page.getByLabel('Find my course or module',{exact:true})).toBeFocused();await page.getByRole('button',{name:'Next modules for Programme 0',exact:true}).click();await expect(page.getByRole('link',{name:'Learning module 7',exact:true})).toBeVisible();
 failModules=true;await page.reload();await expect(page.getByRole('alert').filter({hasText:'Your courses could not be verified'})).toBeVisible();await expect(page.getByText(/No active enrolments yet/)).toHaveCount(0);failModules=false;await page.getByRole('button',{name:'Retry my courses',exact:true}).click();await expect(page.getByRole('link',{name:'Learning module 0',exact:true})).toBeVisible();
 await page.evaluate(()=>{document.documentElement.classList.add('dark');document.documentElement.style.fontSize='24px';});for(const viewport of [{width:375,height:812},{width:812,height:375},{width:1440,height:1000}]){await page.setViewportSize(viewport);await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth?[]:Array.from(document.querySelectorAll('body *')).filter(el=>el.getBoundingClientRect().right>innerWidth+1&&getComputedStyle(el).visibility!=='hidden').slice(-8).map(el=>({tag:el.tagName,text:el.textContent?.slice(0,90),right:Math.round(el.getBoundingClientRect().right),viewport:innerWidth})))).toEqual([]);}
});

test('Pearson Fine Art and craft options expose modules and a course-specific Phase 2 enquiry',async({context,page})=>{
 test.setTimeout(45_000);
 await context.route('https://unipathway-browser-ci.invalid/**',route=>route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:'[]'}));
 await page.setViewportSize({width:375,height:812});await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/qualifications?body=Pearson+BTEC&subject=Fine+Art+%26+Craft&q=textile');
 const consent=page.getByRole('dialog',{name:'Cookie preferences'});if(await consent.isVisible())await consent.getByRole('button',{name:'Reject all'}).click();
 const cards=page.getByRole('region',{name:'Proposed qualifications',exact:true}).getByRole('article');await expect(cards).toHaveCount(2);
 const hnd=cards.filter({has:page.getByRole('heading',{name:'Level 5 Higher National Diploma in Fine Art',exact:true})});
 await hnd.getByText('Modules and craft study · Level 5',{exact:true}).click();
 await expect(hnd.getByText('B2 · Professional Project — 75 credits',{exact:true})).toBeVisible();
 await expect(hnd.getByText(/not additional Pearson units or extra credits/)).toBeVisible();
 const enquiry=hnd.getByRole('link',{name:/Ask about Pearson BTEC Level 5/});
 expect(new URL(await enquiry.getAttribute('href')||'',page.url()).searchParams.get('course')).toBe('Pearson BTEC Level 5 Higher National Diploma in Fine Art');
 await expect(hnd.getByText('Pearson Fine Art specification available from admissions')).toBeVisible();
 await expect(hnd.getByText('Phase 2 · Future intake / register interest')).toBeVisible();
 const interest=hnd.getByRole('link',{name:'Register interest for Phase 2'});
 const interestUrl=new URL(await interest.getAttribute('href')||'',page.url());
 expect(interestUrl.pathname).toBe('/apply');
 expect(interestUrl.searchParams.get('course')).toBe('Pearson BTEC Level 5 Higher National Diploma in Fine Art');
 const enterprise=page.getByRole('region',{name:'Fine art and crafts for women building a business',exact:true});
 await expect(enterprise.getByRole('article')).toHaveCount(8);
 await expect(enterprise.getByText(/Specifically designed for women in Pakistan/)).toBeVisible();
 await expect(enterprise.getByRole('heading',{name:'Sewing and tailoring for women',exact:true})).toBeVisible();
 const workshop=enterprise.getByRole('link',{name:'Enquire about Ecommerce and social selling',exact:true});
 expect(new URL(await workshop.getAttribute('href')||'',page.url()).searchParams.get('course')).toBe('Women’s creative enterprise: Ecommerce and social selling');
 await expect(enterprise.getByText(/They are not Pearson qualifications/)).toBeVisible();
 await page.evaluate(()=>{document.documentElement.classList.add('dark');document.documentElement.style.fontSize='24px';});
 for(const viewport of [{width:375,height:812},{width:812,height:375},{width:1440,height:1000}]){await page.setViewportSize(viewport);await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
});

test('craft discovery restores shared filters and recovers with keyboard focus on narrow screens',async({context,page})=>{
 test.setTimeout(45_000);
 await context.route('https://unipathway-browser-ci.invalid/**',route=>route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:'[]'}));
 await page.setViewportSize({width:375,height:812});await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/creative-crafts?q=sewing&format=Short+course&utm_source=synthetic#crafts-options-heading');
 const consent=page.getByRole('dialog',{name:'Cookie preferences'});if(await consent.isVisible())await consent.getByRole('button',{name:'Reject all'}).click();
 const options=page.getByRole('region',{name:'Choose the craft, then the business skills around it',exact:true});
 await expect(options.getByRole('article')).toHaveCount(1);await page.reload();await expect(page.getByLabel('Search crafts and skills',{exact:true})).toHaveValue('sewing');
 await page.getByLabel('Learning format',{exact:true}).selectOption('Workshop');await expect(page.getByText('No craft matches that search yet.',{exact:true})).toBeVisible();
 await page.goBack();await expect(options.getByRole('article')).toHaveCount(1);
 await page.getByRole('button',{name:'Clear craft filters',exact:true}).click();await expect(page.getByLabel('Search crafts and skills',{exact:true})).toBeFocused();
 expect(new URL(page.url()).searchParams.toString()).toBe('utm_source=synthetic');expect(new URL(page.url()).hash).toBe('#crafts-options-heading');await expect(options.getByRole('article')).toHaveCount(8);
 await page.evaluate(()=>{document.documentElement.classList.add('dark');document.documentElement.style.fontSize='24px';});
 for(const viewport of [{width:375,height:812},{width:812,height:375},{width:1440,height:1000}]){await page.setViewportSize(viewport);await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
});

test('page contents follows qualification filters without obsolete anchors',async({context,page})=>{
 test.setTimeout(45_000);
 await context.route('https://unipathway-browser-ci.invalid/**',route=>route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:'[]'}));
 await page.goto('/qualifications?body=Pearson+BTEC&q=Fine+Art');
 const consent=page.getByRole('dialog',{name:'Cookie preferences'});if(await consent.isVisible())await consent.getByRole('button',{name:'Reject all'}).click();
 const contents=page.getByRole('navigation',{name:'On this page',exact:true});
 await contents.getByText('On this page — jump to a section',{exact:true}).click();
 await expect(contents.getByRole('link',{name:'Level 4 Higher National Certificate in Fine Art',exact:true})).toBeVisible();
 await page.getByLabel('Search programmes',{exact:true}).fill('zz-no-result');
 await expect(contents.getByRole('link',{name:'Level 4 Higher National Certificate in Fine Art',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Reset qualification search',exact:true}).click();
 await expect(contents.getByRole('link',{name:'Level 3 Diploma in Business Studies',exact:true})).toBeVisible();
 expect(await contents.getByRole('link').evaluateAll(links=>links.every(link=>{const target=link.getAttribute('href')?.slice(1);return !!target&&!!document.getElementById(target);}))).toBe(true);
});

test('course enquiry preserves details after failure and locks fields during a pending send',async({context,page})=>{
 test.setTimeout(45_000);
 let requests=0,release=()=>{};
 await context.route('https://unipathway-browser-ci.invalid/**',async route=>{
  if(new URL(route.request().url()).pathname.endsWith('/functions/v1/contact-form')){
   requests++;if(requests===2)await new Promise<void>(resolve=>{release=resolve;});
   return route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:JSON.stringify({success:requests===2})});
  }
  return route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:'[]'});
 });
 await page.goto('/contact?course=Sewing');
 const consent=page.getByRole('dialog',{name:'Cookie preferences'});if(await consent.isVisible())await consent.getByRole('button',{name:'Reject all'}).click();
 await page.getByLabel('Full Name *',{exact:true}).fill('Synthetic Learner');await page.getByLabel('Email *',{exact:true}).fill('learner@example.invalid');
 const form=page.locator('#contact-form');await form.getByRole('button',{name:'Send Message',exact:true}).click();
 await expect(form.getByRole('alert')).toContainText('could not be confirmed');await expect(page.getByLabel('Full Name *',{exact:true})).toHaveValue('Synthetic Learner');await expect(page.getByLabel('Message *',{exact:true})).toHaveValue(/Sewing/);
 await form.getByRole('button',{name:'Send Message',exact:true}).click();await expect(page.getByLabel('Message *',{exact:true})).toBeDisabled();await expect.poll(()=>requests).toBe(2);
 release();await expect(form.getByRole('status')).toContainText('Message sent.');await expect(page.getByLabel('Full Name *',{exact:true})).toBeEmpty();
});


test('career shortcuts activate tabs and failed reads offer explicit retry',async({context,page})=>{
 test.setTimeout(45_000);
 const tenant='00000000-0000-4000-8000-000000000010',user={id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'synthetic-student@unipathway.pk',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
 await context.addInitScript(({user})=>{if(location.origin==='null')return;const token=btoa(JSON.stringify({alg:'HS256',typ:'JWT'}))+'.'+btoa(JSON.stringify({sub:user.id,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600}))+'.synthetic';localStorage.setItem('sb-unipathway-browser-ci-auth-token',JSON.stringify({access_token:token,refresh_token:'synthetic',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,user}));},{user});
 let fail=true;
 await context.route('https://unipathway-browser-ci.invalid/**',route=>{
  const url=new URL(route.request().url()),name=url.pathname.split('/').at(-1);let data:unknown=[];
  if(name==='profiles')data={full_name:'Synthetic learner',tenant_id:tenant};else if(name==='user_roles')data=[{role:'student',tenant_id:tenant}];else if(url.pathname.endsWith('/auth/v1/user'))data=user;
  if(fail&&(name==='partner_universities_public'||name==='job_listings'))return route.fulfill({status:503,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:JSON.stringify({message:'Synthetic unavailable'})});
  return route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:JSON.stringify(data)});
 });
 await page.goto('/student/career');
 const consent=page.getByRole('dialog',{name:'Cookie preferences'});if(await consent.isVisible())await consent.getByRole('button',{name:'Reject all'}).click();
 await page.getByRole('button',{name:'Browse universities',exact:true}).click();await expect(page.getByRole('tab',{name:'Universities',exact:true})).toHaveAttribute('aria-selected','true');await expect(page.getByRole('alert').filter({hasText:'University options could not be loaded'})).toBeVisible();
 fail=false;await page.getByRole('button',{name:'Retry universities',exact:true}).click();await expect(page.getByText('No partner universities found for this country.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Browse jobs',exact:true}).click();await expect(page.getByRole('tab',{name:'Jobs',exact:true})).toHaveAttribute('aria-selected','true');await page.getByRole('button',{name:'Retry opportunities',exact:true}).click();await expect(page.getByText('No job listings available at the moment.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:/CV Builder/}).click();await expect(page.getByLabel('Full Name',{exact:true})).toBeVisible();await expect(page.getByLabel('Work Experience',{exact:true})).toBeVisible();
});

test('Foundation routes student support and employer co-funding enquiries separately',async({context,page})=>{
 test.setTimeout(45_000);
 await context.route('https://unipathway-browser-ci.invalid/**',route=>route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:'[]'}));
 await page.setViewportSize({width:375,height:812});await page.goto('/scholarships');
 const consent=page.getByRole('dialog',{name:'Cookie preferences'});if(await consent.isVisible())await consent.getByRole('button',{name:'Reject all'}).click();
 await expect(page.getByRole('heading',{name:'Fully funded tuition',exact:true})).toBeVisible();
 await page.getByRole('link',{name:'Ask about student fee support',exact:true}).click();await expect(page.getByLabel('Message *',{exact:true})).toHaveValue(/UniPathway Foundation: student fee support/);
 await page.goBack();await page.getByRole('link',{name:'Help fund a student',exact:true}).click();await expect(page.getByLabel('Message *',{exact:true})).toHaveValue(/UniPathway Foundation: employer co-funding and placements/);
 await page.goBack();await expect(page.getByRole('heading',{name:'From supported learning to work opportunities',exact:true})).toBeVisible();
 await page.evaluate(()=>{document.documentElement.classList.add('dark');document.documentElement.style.fontSize='24px';});
 for(const viewport of [{width:375,height:812},{width:812,height:375},{width:1440,height:1000}]){await page.setViewportSize(viewport);await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
});


test('unavailable whiteboard setup provides recovery without exposing schema errors',async({context,page})=>{
 test.setTimeout(45_000);
 const tenant='00000000-0000-4000-8000-000000000010',user={id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'synthetic-student@unipathway.pk',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
 await context.addInitScript(({user})=>{if(location.origin==='null')return;const token=btoa(JSON.stringify({alg:'HS256',typ:'JWT'}))+'.'+btoa(JSON.stringify({sub:user.id,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600}))+'.synthetic';localStorage.setItem('sb-unipathway-browser-ci-auth-token',JSON.stringify({access_token:token,refresh_token:'synthetic',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,user}));},{user});
 let missing=true;
 await context.route('https://unipathway-browser-ci.invalid/**',route=>{
  const url=new URL(route.request().url()),name=url.pathname.split('/').at(-1);let data:unknown=[];
  if(name==='profiles')data={full_name:'Synthetic teacher',tenant_id:tenant};else if(name==='user_roles')data=[{role:'lecturer',tenant_id:tenant}];else if(url.pathname.endsWith('/auth/v1/user'))data=user;
  if(name==='lesson_whiteboards'&&missing)return route.fulfill({status:404,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:JSON.stringify({code:'PGRST205',message:"Could not find the table 'public.lesson_whiteboards' in the schema cache"})});
  return route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:JSON.stringify(data)});
 });
 await page.goto('/lecturer/whiteboards');
 await expect(page.getByRole('alert').filter({hasText:'Whiteboards are unavailable for your centre'})).toBeVisible();await expect(page.getByText(/schema cache/)).toHaveCount(0);await expect(page.getByRole('link',{name:'Return to my dashboard',exact:true})).toHaveAttribute('href','/lecturer');
 missing=false;await page.getByRole('button',{name:'Retry whiteboards',exact:true}).click();await expect(page.getByText(/No authorised boards yet/)).toBeVisible();
});

test('mobile hero shows the complete original image above the copy without downloading video',async({context,page})=>{
 const videos:string[]=[];page.on('request',r=>{if(r.url().endsWith('.mp4'))videos.push(r.url());});
 await context.route('https://unipathway-browser-ci.invalid/**',route=>route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:'[]'}));
 await page.setViewportSize({width:375,height:812});await page.emulateMedia({reducedMotion:'no-preference'});await page.goto('/');
 const heading=page.getByRole('heading',{level:1});await expect(heading).toContainText('Learn online.');
 for(const width of [320,375,430,812]){
  await page.setViewportSize({width,height:812});
  const image=page.locator('main section[aria-labelledby="home-hero-title"] img');
  await expect.poll(()=>image.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true);
  const dimensions=await image.evaluate((img:HTMLImageElement)=>({ratio:img.clientWidth/img.clientHeight,natural:img.naturalWidth/img.naturalHeight,bottom:img.getBoundingClientRect().bottom}));
  expect(Math.abs(dimensions.ratio-dimensions.natural)).toBeLessThan(0.02);
  expect((await heading.boundingBox())!.y).toBeGreaterThan(dimensions.bottom);
  await expect(page.locator('main video')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 expect(videos).toEqual([]);
});

test('student technology labs remain closed before approved backend activation on mobile',async({context,page})=>{
  test.setTimeout(45_000);
  const tenant='00000000-0000-4000-8000-000000000010';
  const user={id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'synthetic-student@unipathway.pk',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
  await context.addInitScript(({user})=>{
   if(location.origin==='null')return;
   const token=btoa(JSON.stringify({alg:'HS256',typ:'JWT'}))+'.'+btoa(JSON.stringify({sub:user.id,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600}))+'.synthetic';
   localStorage.setItem('sb-unipathway-browser-ci-auth-token',JSON.stringify({access_token:token,refresh_token:'synthetic',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,user}));
  },{user});
  const protectedReads:string[]=[],protectedWrites:string[]=[];
  await context.route('https://unipathway-browser-ci.invalid/**',async route=>{
   const request=route.request(),url=new URL(request.url()),name=url.pathname.split('/').at(-1)||'';
   if(/(?:lms_lab_|lab_sessions|lab_vms|unipathway-aws-lab-gateway)/.test(name)){
    if(request.method()==='GET')protectedReads.push(name);
    else protectedWrites.push(name);
   }
   const headers={'access-control-allow-origin':'*','content-type':'application/json'};
   const data=url.pathname.endsWith('/auth/v1/user')?user:name==='profiles'?{full_name:'Synthetic learner',tenant_id:tenant}:name==='user_roles'?[{role:'student',tenant_id:tenant}]:[];
   await route.fulfill({status:200,headers,body:JSON.stringify(data)});
  });
  await page.setViewportSize({width:375,height:812});
  await page.goto('/student/managed-labs');
  const notice=page.getByRole('heading',{name:'Technology lab access is being verified'});
  await expect(notice).toBeVisible();
  await expect(page.getByText(/No AWS or other paid lab has been started/)).toBeVisible();
  await expect(page.getByRole('link',{name:'View your enrolled courses'})).toHaveAttribute('href','/student/courses');
  expect(protectedReads).toEqual([]);
  expect(protectedWrites).toEqual([]);
  for(const viewport of [{width:375,height:812},{width:812,height:375},{width:1440,height:1000}]){
   await page.setViewportSize(viewport);
   await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
});

// Existing navigation scenarios are independent of the announcement; the dedicated
// January campaign scenario below (public smoke) uses a fresh, unsuppressed visit.
test.beforeEach(async({page},testInfo)=>{if(testInfo.title==='January 2027 campaign closes and preserves both enquiry routes')return;await page.addInitScript(()=>sessionStorage.setItem('unipathway:jan-2027-campaign-shown','1'));});

test('study location changes all four subject destinations on mobile', async ({context, page}) => {
  await context.route('https://unipathway-browser-ci.invalid/**', route => route.fulfill({
    status: 200, headers: {'access-control-allow-origin':'*','content-type':'application/json'}, body:'[]',
  }));
  await page.setViewportSize({width:375, height:812});
  await page.goto('/?q=ielts');
  const consent = page.getByRole('dialog', {name:'Cookie preferences'});
  if (await consent.isVisible()) await consent.getByRole('button', {name:'Reject all'}).click();
  const routes = page.getByRole('region', {name:'Study routes'});
  for (const location of ['Online','Jhelum','Online']) {
    const toggle = routes.getByRole('button', {name:location});
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed','true');
    await expect(routes.getByRole('link')).toHaveCount(4);
    for (const subject of ['tuition','ielts','acca','technology']) {
      await expect(routes.locator('a[href="/'+location.toLowerCase()+'/'+subject+'"]')).toHaveCount(1);
    }
  }
});

test('families can send an enquiry from a phone and retry without losing their choices',async({page})=>{
 await page.setViewportSize({width:360,height:800});
 const requests:Record<string,string>[]=[];
 await page.route('**/functions/v1/*',async route=>{
  const request=route.request();
  if(request.url().endsWith('/functions/v1/contact-form')&&request.method()==='POST'){
   requests.push(request.postDataJSON());
   return route.fulfill({json:{success:requests.length===2,id:'synthetic'}});
  }
  return route.fulfill({json:[]});
 });
 await page.goto('/find-a-course?area=tuition');
 const consent=page.getByRole('dialog',{name:'Cookie preferences'});
 if(await consent.isVisible())await consent.getByRole('button',{name:'Reject all'}).click();
 await page.getByRole('button',{name:'Jhelum',exact:true}).click();
 await page.getByLabel('Search courses and tuition').fill('Class 10');
 const card=page.getByRole('article').filter({hasText:'Pakistan board · Class 10'});
 await expect(card).toContainText('PKR 4,500');
 await card.getByRole('button',{name:'Register interest'}).click();
 const dialog=page.getByRole('dialog',{name:'Register interest'});
 await dialog.getByLabel('Parent or guardian name').fill('Synthetic Parent');
 await dialog.getByLabel('Your email').fill('parent@example.invalid');
 await dialog.getByLabel('Physics', {exact:true}).check();
 await dialog.getByLabel(/instalments/).check();
 await dialog.getByLabel(/I agree/).check();
 await dialog.getByText('Request a tuition quote').click();
 await expect(dialog.getByRole('alert')).toBeVisible();
 await dialog.getByText('Request a tuition quote').click();
 await expect(dialog.getByText('Interest registered')).toBeVisible();
 expect(requests).toHaveLength(2);
 expect(requests[1]).toEqual(requests[0]);
 expect(requests[1].message).toMatch(/Jhelum[\s\S]+Physics[\s\S]+instalments/);
 expect(page.url()).not.toContain('parent');
});
