'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');

const root=path.resolve(__dirname,'..');
const evidenceDir=process.env.EVIDENCE_DIR||'';
const routes=[
  '/',
  '/shipping-rates/',
  '/shipping-calculator/',
  '/sea-freight-china-to-singapore/',
  '/air-freight-china-to-singapore/',
  '/furniture-shipping-china-to-singapore/',
  '/building-materials-shipping-to-singapore/',
  '/machinery-shipping-china-to-singapore/'
];
const widths=[320,390,768,1440];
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

async function installConversionSpy(page){
  await page.evaluate(()=>{
    window.__conversionCalls=[];
    window.gtag=(...args)=>window.__conversionCalls.push(args);
    document.addEventListener('click',event=>{
      const link=event.target instanceof Element?event.target.closest('a[href*="wa.me/8613250506198"]'):null;
      if(link)event.preventDefault();
    });
  });
}

async function conversionCalls(page){
  return page.evaluate(()=>window.__conversionCalls.map(args=>({
    command:args[0],
    event:args[1],
    sendTo:args[2]&&args[2].send_to,
    keys:args[2]?Object.keys(args[2]).sort():[]
  })));
}

async function run(){
  if(evidenceDir)fs.mkdirSync(evidenceDir,{recursive:true});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||chromium.executablePath()});
  try{
    for(const width of widths){
      for(const route of routes){
        const page=await browser.newPage({viewport:{width,height:width<500?844:1000}});
        await page.route('https://www.googletagmanager.com/**',request=>request.fulfill({status:200,contentType:'application/javascript',body:''}));
        await page.goto(base+route,{waitUntil:'load'});
        if(evidenceDir){
          const slug=route==='/'?'home':route.split('/').filter(Boolean).join('-');
          await page.screenshot({path:path.join(evidenceDir,`${slug}-${width}.png`)});
        }
        await installConversionSpy(page);

        assert.deepEqual(await conversionCalls(page),[],`${route} ${width}px: a page view must not record a conversion`);
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
        assert.ok(overflow<=0,`${route} ${width}px: horizontal overflow ${overflow}px`);

        const firstWhatsApp=page.locator('a[href^="https://wa.me/8613250506198"]').first();
        assert.ok(await firstWhatsApp.count(),`${route} ${width}px: WhatsApp link`);
        await firstWhatsApp.click();
        const calls=await conversionCalls(page);
        assert.equal(calls.length,1,`${route} ${width}px: one click must send one conversion`);
        assert.deepEqual(calls[0],{
          command:'event',event:'conversion',sendTo,
          keys:['event_callback','send_to']
        },`${route} ${width}px: conversion payload`);
        await page.close();
      }
    }

    for(const route of routes){
      const page=await browser.newPage({viewport:{width:1440,height:1000}});
      await page.route('https://www.googletagmanager.com/**',request=>request.abort('blockedbyclient'));
      await page.goto(base+route,{waitUntil:'load'});
      const result=await page.evaluate(()=>{
        window.gtag=()=>{throw new Error('simulated blocked Google tag')};
        let defaultPreventedBeforeTestCleanup=null;
        document.addEventListener('click',event=>{
          const link=event.target instanceof Element?event.target.closest('a[href*="wa.me/8613250506198"]'):null;
          if(!link)return;
          defaultPreventedBeforeTestCleanup=event.defaultPrevented;
          event.preventDefault();
        },{once:true});
        document.querySelector('a[href^="https://wa.me/8613250506198"]').click();
        return defaultPreventedBeforeTestCleanup;
      });
      assert.equal(result,false,`${route}: blocked tracking must not prevent WhatsApp navigation`);
      await page.close();
    }

    const home=await browser.newPage({viewport:{width:1440,height:1000}});
    await home.route('https://www.googletagmanager.com/**',request=>request.fulfill({status:200,contentType:'application/javascript',body:''}));
    await home.goto(base+'/',{waitUntil:'load'});
    await home.evaluate(()=>{
      window.__conversionCalls=[];
      window.__openedUrls=[];
      window.gtag=(...args)=>window.__conversionCalls.push(args);
      window.open=url=>{window.__openedUrls.push(url);return null};
      document.querySelector('#quoteForm').dispatchEvent(new SubmitEvent('submit',{bubbles:true,cancelable:true}));
    });
    assert.equal((await conversionCalls(home)).length,1,'quote form submit sends one conversion');
    const openedUrls=await home.evaluate(()=>window.__openedUrls);
    assert.equal(openedUrls.length,1,'quote form keeps one WhatsApp opening');
    assert.match(openedUrls[0],/^https:\/\/wa\.me\/8613250506198\?text=/,'quote form keeps the existing WhatsApp destination and prefill');
    await home.close();

    const calculator=await browser.newPage({viewport:{width:390,height:844}});
    await calculator.route('https://www.googletagmanager.com/**',request=>request.fulfill({status:200,contentType:'application/javascript',body:''}));
    await calculator.goto(base+'/shipping-calculator/',{waitUntil:'load'});
    await calculator.locator('[data-field="length"]').fill('15');
    await calculator.locator('[data-field="width"]').fill('100');
    await calculator.locator('[data-field="height"]').fill('100');
    await calculator.locator('[data-field="weight"]').fill('10');
    await calculator.locator('button[type="submit"]').click();
    await installConversionSpy(calculator);
    const dynamicUrl=await calculator.locator('#calculatorWhatsApp').getAttribute('href');
    await calculator.locator('#calculatorWhatsApp').click();
    assert.equal((await conversionCalls(calculator)).length,1,'calculator WhatsApp button sends one conversion');
    assert.match(dynamicUrl,/^https:\/\/wa\.me\/8613250506198\?text=/,'calculator keeps its generated WhatsApp prefill');
    await calculator.close();

    console.log(`Passed Google Ads WhatsApp tracking checks across ${routes.length} pages and ${widths.join(', ')}px viewports without sending live conversion data.`);
  }finally{
    await browser.close();
    server.close();
  }
}

run().catch(error=>{console.error(error);server.close();process.exitCode=1});
