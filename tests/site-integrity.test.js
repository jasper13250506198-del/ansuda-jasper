'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');

function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.name==='.git'||entry.name==='tests'?[]:entry.isDirectory()?walk(path.join(dir,entry.name)):[path.join(dir,entry.name)])}
const htmlFiles=walk(root).filter(file=>file.endsWith('.html')&&!path.basename(file).startsWith('google'));
assert.equal(htmlFiles.length,11,'expected home, calculator/rates, five established services and three phase-four pages');
const publicSourceFiles=walk(root).filter(file=>/\.(?:html|js|json|xml)$/.test(file));
const publicSource=publicSourceFiles.map(file=>fs.readFileSync(file,'utf8')).join('\n');

for(const file of htmlFiles){
  const html=fs.readFileSync(file,'utf8');
  assert.doesNotMatch(html,/https:\/\/www\.googletagmanager\.com\//,`${file}: Google must not load before consent`);
  assert.equal((html.match(/privacy-consent\.js/g)||[]).length,1,`${file}: exactly one consent controller`);
  assert.equal((html.match(/privacy-consent\.css/g)||[]).length,1,`${file}: exactly one consent stylesheet`);
  assert.equal((html.match(/google-ads-tracking\.js/g)||[]).length,1,`${file}: exactly one WhatsApp conversion tracker`);
  assert.match(html,/<title>[^<]+<\/title>/,`${file}: title`);
  assert.match(html,/<meta name="description" content="[^"]+">/,`${file}: meta description`);
  assert.match(html,/<link rel="canonical" href="https:\/\/sgshipping\.com\.cn\/[^"]*">/,`${file}: canonical`);
  assert.doesNotMatch(html,/https:\/\/wa\.me\/(?!8613250506198)/,`${file}: unexpected WhatsApp number`);
  for(const match of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)){
    const url=match[1].split(/[?#]/)[0];
    if(url==='/'||url.startsWith('/#'))continue;
    const local=path.join(root,decodeURIComponent(url).replace(/^\//,''));
    const target=path.extname(local)?local:path.join(local,'index.html');
    assert.ok(fs.existsSync(target),`${file}: missing internal target ${url}`);
  }
}

const conversionTracker=fs.readFileSync(path.join(root,'assets/google-ads-tracking.js'),'utf8');
const privacyConsent=fs.readFileSync(path.join(root,'assets/privacy-consent.js'),'utf8');
assert.match(conversionTracker,/conversionId='AW-18604040787'/,'conversion ID from the original Google Ads event snippet');
assert.match(conversionTracker,/conversionLabel='k8l1CIvD1sMdENPEjKdF'/,'conversion label from the original Google Ads event snippet');
assert.doesNotMatch(conversionTracker,/k811CIvD1sMdENPEjKdF/,'do not use the screenshot transcription with two digit ones');
assert.doesNotMatch(conversionTracker,/Name \/ Company|Cargo details|text=/,'conversion payload contains no enquiry or WhatsApp prefill data');
assert.match(conversionTracker,/hasAdsConsent/,'conversion tracking is consent-gated');
assert.match(privacyConsent,/googleTagId='AW-18604040787'/,'Google tag is directly associated with the Google Ads conversion ID');
assert.match(privacyConsent,/gtag\/js\?id=/,'Google tag uses the gtag.js loader');
assert.doesNotMatch(privacyConsent,/GTM-TRXMZGNH|gtm\.js\?id=/,'the former Tag Manager container is not used as a Google Ads tag');
for(const field of ['ad_storage','analytics_storage','ad_user_data','ad_personalization'])assert.match(privacyConsent,new RegExp(`${field}:value`),`Consent Mode v2 field ${field}`);
assert.match(privacyConsent,/consent','default',consentValues\('denied'\)/,'tracking consent defaults to denied');
assert.match(privacyConsent,/If you reject before accepting, the Google tag is not loaded/,'English privacy statement');
assert.match(privacyConsent,/如果您在同意前选择拒绝，Google tag 不会加载/,'Chinese privacy statement');
assert.match(privacyConsent,/Refusing tracking does not prevent WhatsApp contact, the enquiry form or freight calculations/,'English refusal notice');
assert.match(privacyConsent,/拒绝追踪不会妨碍 WhatsApp 联系、询价表单或运费计算/,'Chinese refusal notice');

for(const relative of ['shipping-rates/index.html','shipping-calculator/index.html']){
  const html=fs.readFileSync(path.join(root,relative),'utf8');
  assert.equal((html.match(/<h1\b/g)||[]).length,1,`${relative}: exactly one H1`);
  assert.match(html,/data-zh="[^"]+"/,`${relative}: Chinese content`);
}

const rates=fs.readFileSync(path.join(root,'shipping-rates/index.html'),'utf8');
for(const text of ['SGD 40','SGD 50','SGD 60','SGD 70','SGD 80/CBM','SGD 1.80','SGD 11','SGD 17','SGD 6.00/KG','SGD 5.50/KG','SGD 5.30/KG','SGD 5.10/KG','Singapore Import GST','Prohibited &amp; Controlled Goods'])assert.ok(rates.toLowerCase().includes(text.toLowerCase()),`rates page missing ${text}`);
for(const keyword of ['China to Singapore Shipping Rates','Sea Freight Rates China to Singapore','China to Singapore Air Freight Rates'])assert.ok(rates.toLowerCase().includes(keyword.toLowerCase()),`rates page missing keyword ${keyword}`);
const calculator=fs.readFileSync(path.join(root,'shipping-calculator/index.html'),'utf8');
for(const keyword of ['Shipping Cost &amp; CBM Calculator','shipping cost calculator Singapore','CBM calculator'])assert.ok(calculator.toLowerCase().includes(keyword.toLowerCase()),`calculator page missing keyword ${keyword}`);
assert.match(rates,/For each package, use the greater of actual weight and volumetric weight/,'small-parcel final rule in English');
assert.match(rates,/每件货物分别比较实际重量与体积重量并取较大值/,'small-parcel final rule in Chinese');
assert.match(rates,/Add all actual weights and all volumetric weights separately/,'air-freight final rule in English');
assert.match(rates,/分别汇总所有货物的实际总重量和总体积重量/,'air-freight final rule in Chinese');
assert.doesNotMatch(rates,/Pending confirmation:|待确认：/,'no obsolete pending billing rule');
assert.match(calculator,/海运小件：每件货物分别比较实际重量与体积重量/,'calculator small-parcel explanation');
assert.match(calculator,/空运：分别计算整票实际总重量和总体积重量/,'calculator air-freight explanation');
assert.doesNotMatch(calculator,/confirmedWeight|Layout Fix V3|layout-version/,'no obsolete manual override or temporary marker');
assert.match(calculator,/calculator-layout-v3\.css\?v=[^"']+/,'versioned V3 layout stylesheet');
assert.match(calculator,/shipping-calculator\.js\?v=[^"']+/,'versioned calculator script');
assert.ok(fs.existsSync(path.join(root,'assets/calculator-layout-v3.css')),'V3 layout stylesheet exists');

const sitemap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
assert.equal((sitemap.match(/<url>/g)||[]).length,11,'sitemap URL count');
assert.match(sitemap,/shipping-rates\//);assert.match(sitemap,/shipping-calculator\//);
assert.match(sitemap,/shipping-cases\//);assert.match(sitemap,/project-cargo-shipping-china-to-singapore\//);assert.match(sitemap,/open-top-container-oversized-cargo-shipping\//);
const sea=fs.readFileSync(path.join(root,'sea-freight-china-to-singapore/index.html'),'utf8');
assert.match(sea,/12–18 days/,'sea freight transit update');
assert.match(sea,/each piece uses the greater of actual and volumetric weight/,'sea FAQ final small-parcel rule');
const air=fs.readFileSync(path.join(root,'air-freight-china-to-singapore/index.html'),'utf8');
assert.match(air,/total actual weight and total volumetric weight are calculated separately/,'air FAQ final rule');
const home=fs.readFileSync(path.join(root,'index.html'),'utf8');
const calculatorScript=fs.readFileSync(path.join(root,'assets/shipping-calculator.js'),'utf8');
assert.doesNotMatch(publicSource,/12[–-]15\s*(?:days?|个工作日)|working days/i,'no obsolete sea-freight transit wording');
assert.match(home,/Sea and air transit times are references only and are not guaranteed delivery times\./,'home English transit disclaimer');
assert.match(home,/海运及空运时效均仅供参考，并非保证送达时间。/,'home Chinese transit disclaimer');
assert.match(rates,/Reference transit time is approximately 12–18 days and is not a guaranteed delivery time\./,'rates sea-freight transit disclaimer');
assert.match(rates,/Reference transit time is approximately 3–6 days and is not a guaranteed delivery time\./,'rates air-freight transit disclaimer');
assert.match(rates,/参考运输时效约为 12–18 天，并非保证送达时间。/,'rates Chinese sea-freight transit disclaimer');
assert.match(rates,/参考运输时效约为 3–6 天，并非保证送达时间。/,'rates Chinese air-freight transit disclaimer');
assert.match(air,/Reference transit is approximately 3–6 days and is not a guaranteed delivery time\./,'air service-page transit disclaimer');
assert.match(calculatorScript,/transit:'12–18 days'/,'calculator sea-freight transit');
assert.match(calculatorScript,/transit:'3–6 days'/,'calculator air-freight transit');
assert.match(calculatorScript,/transitDisclaimer:'Reference only; not a guaranteed delivery time\.'/,'calculator English transit disclaimer');
assert.match(calculatorScript,/transitDisclaimer:'仅供参考，并非保证送达时间。'/,'calculator Chinese transit disclaimer');
assert.match(home,/For cargo accepted after review, standard quotations include customs clearance and normal delivery to the agreed Singapore address\./,'home conditional clearance inclusion');
assert.match(home,/对于审核后可承运的货物，标准报价包含清关服务及新加坡约定地址的普通派送。/,'home Chinese conditional clearance inclusion');
assert.match(rates,/For cargo accepted after review, standard shipping rates include customs clearance and normal delivery to the agreed Singapore address\./,'rates conditional clearance inclusion');
assert.match(rates,/许可证、特殊货物清关要求、进口商责任及非标准派送费用须根据实际货物另行确认。/,'rates Chinese clearance limitations');
assert.doesNotMatch(home,/Customs Clearance Included<|费用包含清关及新加坡全岛普通地址派送到门/,'home has no unconditional clearance summary');
assert.doesNotMatch(rates,/data-en="Customs clearance included"|运输价格包含清关及新加坡全岛普通地址派送到门/,'rates have no unconditional clearance summary');
assert.match(sea,/supplier pickup or receipt at the China warehouse, multi-supplier consolidation, packing and final measurement, shared-container loading, sea transport, Singapore deconsolidation and customs-clearance arrangements/,'complete LCL process');
assert.match(sea,/precise sequence and handover points depend on the cargo and confirmed service scope/,'LCL sequence remains shipment-specific');
for(const relative of ['index.html','sea-freight-china-to-singapore/index.html','air-freight-china-to-singapore/index.html','furniture-shipping-china-to-singapore/index.html','building-materials-shipping-to-singapore/index.html','machinery-shipping-china-to-singapore/index.html']){
  const html=fs.readFileSync(path.join(root,relative),'utf8');
  assert.match(html,/href="\/shipping-rates\//,`${relative}: rates link`);
  assert.match(html,/href="\/shipping-calculator\//,`${relative}: calculator link`);
}

console.log(`Passed SEO and internal-link checks across ${htmlFiles.length} HTML pages and 11 sitemap URLs.`);
