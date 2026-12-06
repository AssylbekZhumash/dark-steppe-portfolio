// Run with Playwright installed and BASE_URL pointing to the local portfolio.
const pw=require(process.env.PW || 'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base=process.env.BASE_URL || 'http://127.0.0.1:8473/';
const results=[];
async function suite(engine){
 const b=await pw[engine].launch({headless:true});
 const p=await b.newPage({reducedMotion:'reduce'});
 const errors=[];const requests=new Set();
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.add(new URL(r.url()).origin));
 p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
 async function test(id,fn){
   try{const evidence=await fn();results.push({engine,version:b.version(),id,status:'PASS',evidence})}
   catch(e){results.push({engine,version:b.version(),id,status:'FAIL',evidence:String(e)});}
 }
 try{
 await p.addInitScript(()=>{for(const k of ['localStorage','sessionStorage']) Object.defineProperty(window,k,{get(){throw new DOMException('Blocked','SecurityError')}})});
 await p.goto(base+'?lang=ru');
 await test('T01',async()=>{const s=await p.locator('#education').innerText();for(const v of ['Абая','JUZ40','KBTU','третьем курсе'])assert.ok(s.includes(v));assert.match(await p.locator('h1').innerText(),/Жұмаш/);return 'RU identity and education';});
 await test('T02',async()=>{for(const l of ['kk','ru','en']){await p.goto(base+'?lang='+l);assert.equal(await p.locator('#projects article').count(),3);const s=await p.locator('#skills').innerText();for(const k of ['PP1','PP2','Python','SQL'])assert.ok(s.includes(k));}return 'Three lab entries and skills in each language';});
 await test('T03',async()=>{await p.goto(base+'?lang=ru');assert.match(await p.locator('#interests').innerText(),/второе место/);assert.match(await p.locator('#plans').innerText(),/Планирую/);return 'Achievement and future goal on separate sections';});
 await test('T04',async()=>{for(const id of ['education','skills','interests','projects','plans','contact']){await p.goto(base+'?lang=ru#'+id);for(const l of ['en','kk','ru']){const key=p.locator('[data-lang='+l+']');await key.focus();await key.press('Space');assert.equal(new URL(p.url()).hash,'#'+id);assert.equal(await p.locator('html').getAttribute('lang'),l);assert.equal(await key.getAttribute('aria-pressed'),'true');}}return '18 language switches; storage blocked';});
 await test('T05',async()=>{for(const width of [360,375,768,1440]){await p.setViewportSize({width,height:850});for(const l of ['kk','ru','en']){await p.goto(base+'?lang='+l);await p.evaluate(()=>document.fonts.ready);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll('h1,h2,h3')].every(e=>e.scrollWidth<=e.clientWidth+1)));}}return '12 viewport/language combinations';});
 await test('T06',async()=>{await p.goto(base);for(const id of ['education','skills','interests','projects','plans']){await p.locator('nav a[href="#'+id+'"]').click();assert.equal(await p.evaluate(()=>document.activeElement.id),id);}return 'All five menu links target and focus their sections';});
 await test('T07',async()=>{await p.goto(base+'?lang=en');await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.className),'skip');await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>document.activeElement.id),'main');await p.locator('#theme').focus();await p.keyboard.press('Shift+Tab');assert.equal(await p.evaluate(()=>document.activeElement.dataset.lang),'en');return 'Skip link, Enter and reverse Tab';});
 await test('T08',async()=>{assert.equal(await p.locator('#contact a').getAttribute('href'),'https://github.com/AssylbekZhumash');assert.equal(await p.locator('form,input').count(),0);assert.match(await p.locator('#contact p').innerText(),/analytics/);return 'Profile URL, privacy copy, no form in scope';});
 await test('T09',async()=>{await p.goto(base+'?lang=unknown#missing');assert.equal(await p.locator('html').getAttribute('lang'),'kk');await p.locator('[data-lang=en]').click();assert.equal(await p.locator('html').getAttribute('lang'),'en');return 'Unknown locale and anchor recover';});
 await test('T10',async()=>{assert.equal(await p.locator('h1').count(),1);assert.equal(await p.locator('section[aria-labelledby]').count(),5);assert.equal(await p.locator('#steppe').getAttribute('aria-hidden'),'true');assert.equal(await p.locator('.halo').evaluate(e=>getComputedStyle(e).animationName),'none');return 'Heading structure, decorative image, reduced motion';});
 await test('T11',async()=>{await p.locator('#theme').press('Space');assert.equal(await p.locator('html').getAttribute('data-theme'),'light');await p.locator('#theme').press('Space');assert.equal(await p.locator('html').getAttribute('data-theme'),'dark');return 'Both themes via keyboard';});
 await test('T12',async()=>{assert.deepEqual([...requests],[new URL(base).origin]);assert.deepEqual(errors,[]);return 'Only local requests; zero page errors or 4xx/5xx';});
 await test('T13',async()=>{for(const l of ['kk','ru','en']){await p.goto(base+'?lang='+l);assert.equal(await p.evaluate(()=>document.characterSet),'UTF-8');assert.ok((await p.title()).length>15);assert.ok((await p.locator('meta[name=description]').getAttribute('content')).length>30);assert.ok(!(await p.locator('body').innerText()).includes('\uFFFD'));}return 'UTF-8, title, description per locale';});
 }finally{await b.close()}
}
(async()=>{for(const engine of ['chromium','firefox'])await suite(engine);fs.writeFileSync(path.join(__dirname,'results.json'),JSON.stringify(results,null,2));console.log(results.filter(r=>r.status==='FAIL'));console.log(results.length+' executions');if(results.some(r=>r.status==='FAIL'))process.exitCode=1;})().catch(e=>{console.error(e);process.exitCode=1});
