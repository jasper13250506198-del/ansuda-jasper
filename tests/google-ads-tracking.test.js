'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');

const root=path.resolve(__dirname,'..');
const evidenceDir=process.env.EVIDENCE_DIR||'';
const consentKey='ansuda_tracking_consent_v1';
const routes=[
  '/',
  '/shipping-rates/',
  '/shipping-calculator/',
  '/sea-freight-china-to-singapore/',
  '/air-freight-china-to-singapore/',
  '/furniture-shipping-china-to-singapore/',
  '/building-materials-shipping-to-singapore/',
  '/machinery-shipping-china-to-singapore/',
  '/shipping-cases/',
  '/project-cargo-shipping-china-to-singapore/',
  '/open-top-container-oversized-cargo-shipping/'
];
const widths=[320,390,768,1440];
const googleTagId='AW-18604040787';
const sendTo='AW-18604040787/k8l1CIvD1sMdENPEjKdF';
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.jpg':'image/jpeg','.webp':'image/webp','.avif':'image/avif'};

const server=http.createServer((request,response)=>{
  const pathname=decodeURIComponent(new URL(request.url,'http://127.0.0.1').pathname);
  if(pathname==='/favicon.ico'){response.writeHead(204);return response.end()}
  let file=path.join(root,pathname.replace(/^\//,''));
  if(pathname.endsWith('/'))file=path.join(file,'index.html');
  if(!path.extname(file))file=path.join(file,'index.html');
  if(!file.startsWith(root)||!fs.existsSync(file)){response.writeHead(404);return response.end('Not found')}
  response.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});
  fs.createReadStream(file).pipe(response);
});

const googleHosts=['www.googletagmanager.com','www.google-analytics.com','google-analytics.com','www.doubleclick.net','doubleclick.net','googleads.g.doubleclick.net','stats.g.doubleclick.net','www.google.com'];

async function preparePage(browser,{width,choice}){
  const page=await browser.newPage({viewport:{width,height:width<500?844:1000}});
  const googleRequests=[];
  for(const host of googleHosts){
    await page.route(`https://${host}/**`,request=>{
      googleRequests.push(request.request().url());
      return request.fulfill({status:200,contentType:'application/javascript',body:''});
    });
  }
  if(choice){
    await page.addInitScript(({key,value})=>{
      try{window.localStorage.setItem(key,JSON.stringify({choice:value,savedAt:Date.now()}))}catch(_error){}
    },{key:consentKey,value:choice});
  }
  return{page,googleRequests};
}

async function installConversionSpy(page){
  await page.evaluate(()=>{
    window.__conversionCalls=[];
    window.gtag=(...args)=>window.__conversionCalls.push(args);
  });
}

async function preventWhatsAppNavigation(page){
  await page.evaluate(()=>{
    document.addEventListener('click',event=>{
      const link=event.target instanceof Element?event.target.closest('a[href*="wa.me/8613250506198"]'):null;
      if(link)event.preventDefault();
    });
  });
}

async function conversionCalls(page){
  return page.evaluate(()=>window.__conversionCalls.filter(args=>args[1]==='conversion').map(args=>({
    command:args[0],
    event:args[1],
    sendTo:args[2]&&args[2].send_to,
    keys:args[2]?Object.keys(args[2]).sort():[]
  })));
}

async function assertAllWhatsAppLinks(page,{expectedToTrack,label}){
  await installConversionSpy(page);
  await preventWhatsAppNavigation(page);
  const links=page.locator('a[href^="https://wa.me/8613250506198"]:not([aria-disabled="true"])');
  const count=await links.count();
  assert.ok(count>0,`${label}: at least one enabled WhatsApp link`);
  for(let index=0;index<count;index++){
    await links.nth(index).evaluate(link=>link.click());
    const calls=await conversionCalls(page);
    assert.equal(calls.length,expectedToTrack?index+1:0,`${label}: WhatsApp link ${index+1}/${count} conversion count`);
    if(expectedToTrack){
      assert.deepEqual(calls[index],{
        command:'event',event:'conversion',sendTo,
        keys:['event_callback','send_to']
      },`${label}: WhatsApp link ${index+1}/${count} payload`);
    }
  }
  return count;
}

async function fillCalculator(page){
  await page.locator('[data-field="length"]').fill('15');
  await page.locator('[data-field="width"]').fill('100');
  await page.locator('[data-field="height"]').fill('100');
  await page.locator('[data-field="weight"]').fill('10');
  await page.locator('button[type="submit"]').click();
}

async function run(){
  if(evidenceDir)fs.mkdirSync(evidenceDir,{recursive:true});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||chromium.executablePath()});
  let acceptedLinks=0;
  let rejectedLinks=0;
  try{
    for(const width of widths){
      for(const route of routes){
        const label=`${route} ${width}px rejected`;
        const{page,googleRequests}=await preparePage(browser,{width});
        await page.goto(base+route,{waitUntil:'load'});
        assert.equal(googleRequests.length,0,`${label}: Google tag must not load before a choice`);
        assert.equal(await page.locator('#ansudaPrivacyBanner').isVisible(),true,`${label}: consent banner`);
        const overflowBefore=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
        assert.ok(overflowBefore<=0,`${label}: banner horizontal overflow ${overflowBefore}px`);

        if(route==='/'&&width===390){
          await page.locator('#ansudaPrivacyBanner [data-privacy-action="details"]').click();
          assert.match(await page.locator('#ansudaPrivacyBody').innerText(),/Optional Google Ads measurement/,'English privacy notice');
          if(evidenceDir)await page.screenshot({path:path.join(evidenceDir,'privacy-dialog-390.png')});
          await page.locator('#ansudaPrivacyBackdrop [data-privacy-action="language"]').click();
          assert.match(await page.locator('#ansudaPrivacyBody').innerText(),/可选的 Google Ads 衡量/,'Chinese privacy notice');
          await page.locator('#ansudaPrivacyBackdrop [data-privacy-action="close"]').last().click();
        }

        await page.locator('#ansudaPrivacyBanner [data-privacy-action="reject"]').click();
        assert.equal(await page.evaluate(()=>window.AnsudaPrivacyConsent.getStatus()),'denied',`${label}: denied status`);
        assert.equal(googleRequests.length,0,`${label}: rejection must not load Google tag`);
        assert.equal(await page.locator('script[data-ansuda-google-tag]').count(),0,`${label}: no Google script element`);

        const navigationPrevented=await page.evaluate(()=>{
          let state=null;
          document.addEventListener('click',event=>{
            const link=event.target instanceof Element?event.target.closest('a[href*="wa.me/8613250506198"]'):null;
            if(!link)return;
            state=event.defaultPrevented;
            event.preventDefault();
          },{once:true});
          document.querySelector('a[href^="https://wa.me/8613250506198"]:not([aria-disabled="true"])').click();
          return state;
        });
        assert.equal(navigationPrevented,false,`${label}: tracking must not block WhatsApp navigation`);
        rejectedLinks+=await assertAllWhatsAppLinks(page,{expectedToTrack:false,label});
        await page.close();

        const acceptedLabel=`${route} ${width}px accepted`;
        const accepted=await preparePage(browser,{width,choice:'granted'});
        await accepted.page.goto(base+route,{waitUntil:'load'});
        assert.deepEqual(accepted.googleRequests,[`https://www.googletagmanager.com/gtag/js?id=${googleTagId}`],`${acceptedLabel}: one correctly associated Google tag`);
        assert.equal(await accepted.page.evaluate(()=>window.AnsudaPrivacyConsent.getStatus()),'granted',`${acceptedLabel}: granted status`);
        assert.equal(await accepted.page.locator('#ansudaPrivacyBanner').isVisible(),false,`${acceptedLabel}: no repeated banner`);
        assert.equal(await accepted.page.locator('script[data-ansuda-google-tag]').count(),1,`${acceptedLabel}: one Google script element`);
        const overflow=await accepted.page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
        assert.ok(overflow<=0,`${acceptedLabel}: horizontal overflow ${overflow}px`);
        if(evidenceDir){
          const slug=route==='/'?'home':route.split('/').filter(Boolean).join('-');
          await accepted.page.screenshot({path:path.join(evidenceDir,`${slug}-${width}.png`)});
        }
        acceptedLinks+=await assertAllWhatsAppLinks(accepted.page,{expectedToTrack:true,label:acceptedLabel});
        await accepted.page.close();
      }
    }

    const association=await preparePage(browser,{width:1440,choice:'granted'});
    await association.page.goto(base+'/',{waitUntil:'load'});
    const tagCommands=await association.page.evaluate(()=>window.dataLayer.map(entry=>Array.from(entry).map(value=>value instanceof Date?'date':value)));
    const defaultConsent=tagCommands.find(entry=>entry[0]==='consent'&&entry[1]==='default');
    const grantedConsent=tagCommands.find(entry=>entry[0]==='consent'&&entry[1]==='update');
    assert.deepEqual(defaultConsent[2],{ad_storage:'denied',analytics_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'},'Consent Mode v2 defaults');
    assert.deepEqual(grantedConsent[2],{ad_storage:'granted',analytics_storage:'granted',ad_user_data:'granted',ad_personalization:'granted'},'Consent Mode v2 grant update');
    assert.ok(tagCommands.some(entry=>entry[0]==='config'&&entry[1]===googleTagId),'Google tag config uses conversion ID');
    await association.page.close();

    for(const choice of ['granted','denied']){
      const home=await preparePage(browser,{width:1440,choice});
      await home.page.goto(base+'/',{waitUntil:'load'});
      await home.page.evaluate(()=>{
        window.__conversionCalls=[];
        window.__openedUrls=[];
        window.gtag=(...args)=>window.__conversionCalls.push(args);
        window.open=url=>{window.__openedUrls.push(url);return null};
        document.querySelector('#quoteForm').dispatchEvent(new SubmitEvent('submit',{bubbles:true,cancelable:true}));
      });
      assert.equal((await conversionCalls(home.page)).length,choice==='granted'?1:0,`quote form ${choice}: conversion count`);
      const openedUrls=await home.page.evaluate(()=>window.__openedUrls);
      assert.equal(openedUrls.length,1,`quote form ${choice}: one WhatsApp opening`);
      assert.match(openedUrls[0],/^https:\/\/wa\.me\/8613250506198\?text=/,`quote form ${choice}: destination and prefill`);
      if(choice==='denied')assert.equal(home.googleRequests.length,0,'quote form denied: no Google request');
      await home.page.close();

      const calculator=await preparePage(browser,{width:390,choice});
      await calculator.page.goto(base+'/shipping-calculator/',{waitUntil:'load'});
      await installConversionSpy(calculator.page);
      await fillCalculator(calculator.page);
      assert.equal((await conversionCalls(calculator.page)).length,0,`calculator ${choice}: calculation is not a conversion`);
      const dynamicUrl=await calculator.page.locator('#calculatorWhatsApp').getAttribute('href');
      await preventWhatsAppNavigation(calculator.page);
      await calculator.page.locator('#calculatorWhatsApp').click();
      assert.equal((await conversionCalls(calculator.page)).length,choice==='granted'?1:0,`calculator ${choice}: WhatsApp conversion count`);
      assert.match(dynamicUrl,/^https:\/\/wa\.me\/8613250506198\?text=/,`calculator ${choice}: generated WhatsApp prefill`);
      if(choice==='denied')assert.equal(calculator.googleRequests.length,0,'calculator denied: no Google request');
      await calculator.page.close();
    }

    // Lifecycle: first visit -> grant -> withdraw -> re-grant
    {
      const life=await preparePage(browser,{width:1440});
      const lpage=life.page;
      await lpage.goto(base+'/',{waitUntil:'load'});
      assert.equal(await lpage.evaluate(()=>window.AnsudaPrivacyConsent.getStatus()),'unset','lifecycle: first visit has no choice');
      assert.equal(life.googleRequests.length,0,'lifecycle: no Google request before a choice');
      assert.equal(await lpage.locator('#ansudaPrivacyBanner').isVisible(),true,'lifecycle: banner shown on first visit');

      await installConversionSpy(lpage);
      await preventWhatsAppNavigation(lpage);

      await lpage.locator('#ansudaPrivacyBanner [data-privacy-action="accept"]').click();
      assert.equal(await lpage.evaluate(()=>window.AnsudaPrivacyConsent.getStatus()),'granted','lifecycle: granted after accept');
      assert.equal(life.googleRequests.length,1,'lifecycle: one Google tag request after grant');
      const waLink=lpage.locator('a[href^="https://wa.me/8613250506198"]:not([aria-disabled="true"])').first();
      await waLink.evaluate(link=>link.click());
      assert.equal((await conversionCalls(lpage)).length,1,'lifecycle: one conversion after grant');
      const requestsAfterGrant=life.googleRequests.length;

      await lpage.evaluate(()=>{document.cookie='_gcl_test=1; Path=/'});
      await lpage.evaluate(()=>window.AnsudaPrivacyConsent.setChoice('denied'));
      assert.equal(await lpage.evaluate(()=>window.AnsudaPrivacyConsent.getStatus()),'denied','lifecycle: consent withdrawn');
      assert.doesNotMatch(await lpage.evaluate(()=>document.cookie),/_gcl_/,'lifecycle: measurement cookies removed on withdrawal');
      assert.equal(life.googleRequests.length,requestsAfterGrant,'lifecycle: no new Google request after withdrawal');
      await waLink.evaluate(link=>link.click());
      assert.equal((await conversionCalls(lpage)).length,1,'lifecycle: no new conversion after withdrawal');

      await lpage.evaluate(()=>window.AnsudaPrivacyConsent.setChoice('granted'));
      assert.equal(await lpage.evaluate(()=>window.AnsudaPrivacyConsent.getStatus()),'granted','lifecycle: re-consented');
      assert.equal(await lpage.locator('script[data-ansuda-google-tag]').count(),1,'lifecycle: no duplicate Google tag script');
      await waLink.evaluate(link=>link.click());
      assert.equal((await conversionCalls(lpage)).length,2,'lifecycle: conversion after re-consent');
      const waHref=await waLink.getAttribute('href');
      assert.match(waHref,/^https:\/\/wa\.me\/8613250506198\?text=/,'lifecycle: WhatsApp destination and prefill remain intact');
      await lpage.close();
    }

    // Preference expiry after 180 days, including the localStorage record
    const expiredMs=(60*60*24*180+1)*1000;
    for(const [label,payload] of [
      ['expired grant',{choice:'granted',savedAt:Date.now()-expiredMs}],
      ['legacy raw value','granted'],
      ['corrupt record','{broken-json']
    ]){
      const pagePair=await preparePage(browser,{width:1440});
      await pagePair.page.addInitScript(({key,payload})=>{
        try{localStorage.setItem(key,typeof payload==='string'?payload:JSON.stringify(payload))}catch(_error){}
      },{key:consentKey,payload});
      await pagePair.page.goto(base+'/',{waitUntil:'load'});
      assert.equal(await pagePair.page.evaluate(()=>window.AnsudaPrivacyConsent.getStatus()),'unset',`${label}: expired/invalid preference treated as unset`);
      assert.equal(pagePair.googleRequests.length,0,`${label}: no Google request`);
      assert.equal(await pagePair.page.evaluate(key=>localStorage.getItem(key),consentKey),null,`${label}: stale localStorage record cleared`);
      await pagePair.page.close();
    }

    console.log(`Passed consent-gated Google Ads checks across ${routes.length} pages and ${widths.join(', ')}px viewports; verified ${acceptedLinks} accepted and ${rejectedLinks} rejected WhatsApp-link interactions without live conversion traffic.`);
  }finally{
    await browser.close();
    server.close();
  }
}

run().catch(error=>{console.error(error);server.close();process.exitCode=1});
