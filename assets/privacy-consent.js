'use strict';

(function initializePrivacyConsent(){
  const googleTagId='AW-18604040787';
  const storageKey='ansuda_tracking_consent_v1';
  const cookieName='ansuda_tracking_consent';
  const validChoices=new Set(['granted','denied']);
  const preferenceLifetime=60*60*24*180;
  let choice=readChoice();
  let googleTagLoaded=false;
  let modalLanguage='en';
  let lastFocusedElement=null;

  window.dataLayer=window.dataLayer||[];
  window.gtag=window.gtag||function(){window.dataLayer.push(arguments)};
  window.gtag('consent','default',consentValues('denied'));
  window.gtag('set','ads_data_redaction',true);
  window.gtag('set','url_passthrough',false);

  function consentValues(value){
    return{
      ad_storage:value,
      analytics_storage:value,
      ad_user_data:value,
      ad_personalization:value
    };
  }

  function readChoice(){
    let storedChoice=null;
    try{
      const raw=window.localStorage.getItem(storageKey);
      if(raw){
        let parsed=null;
        try{parsed=JSON.parse(raw)}catch(_error){parsed=null}
        if(parsed&&validChoices.has(parsed.choice)&&typeof parsed.savedAt==='number'&&Number.isFinite(parsed.savedAt)){
          const ageMs=Date.now()-parsed.savedAt;
          if(ageMs<=preferenceLifetime*1000)storedChoice=parsed.choice;
        }
        if(!storedChoice)window.localStorage.removeItem(storageKey);
      }
    }catch(_error){}
    if(storedChoice)return storedChoice;
    const match=document.cookie.match(new RegExp('(?:^|; )'+cookieName+'=([^;]*)'));
    const stored=match?decodeURIComponent(match[1]):'';
    return validChoices.has(stored)?stored:'unset';
  }

  function persistChoice(value){
    try{window.localStorage.setItem(storageKey,JSON.stringify({choice:value,savedAt:Date.now()}))}catch(_error){}
    const secure=window.location.protocol==='https:'?'; Secure':'';
    document.cookie=`${cookieName}=${encodeURIComponent(value)}; Max-Age=${preferenceLifetime}; Path=/; SameSite=Lax${secure}`;
  }

  function removeGoogleCookies(){
    const names=document.cookie.split(';').map(part=>part.split('=')[0].trim()).filter(name=>/^_gcl_/.test(name));
    for(const name of names)document.cookie=`${name}=; Max-Age=0; Path=/; SameSite=Lax`;
  }

  function loadGoogleTag(){
    if(googleTagLoaded)return;
    googleTagLoaded=true;
    window.gtag('js',new Date());
    window.gtag('config',googleTagId);
    const script=document.createElement('script');
    script.async=true;
    script.src=`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(googleTagId)}`;
    script.dataset.ansudaGoogleTag='true';
    (document.head||document.documentElement).appendChild(script);
  }

  function applyChoice(value,{persist=true}={}){
    if(!validChoices.has(value))return false;
    choice=value;
    if(persist)persistChoice(value);
    window.gtag('consent','update',consentValues(value));
    if(value==='granted')loadGoogleTag();
    else removeGoogleCookies();
    updateInterface();
    window.dispatchEvent(new CustomEvent('ansuda:consentchange',{detail:{choice:value}}));
    return true;
  }

  function pageLanguage(){
    return document.documentElement.lang.toLowerCase().startsWith('zh')?'zh':'en';
  }

  const copy={
    en:{
      bannerTitle:'Privacy & cookies',
      bannerText:'With your permission, we use optional Google Ads measurement to count WhatsApp enquiry clicks. Rejecting does not affect WhatsApp, the enquiry form or the freight calculator.',
      details:'Privacy details',reject:'Reject optional tracking',accept:'Accept tracking',settings:'Privacy & cookie settings',
      dialogTitle:'ANSUDA Privacy & Cookie Notice',language:'中文',close:'Close',statusGranted:'Optional Google Ads tracking is currently allowed.',statusDenied:'Optional Google Ads tracking is currently refused.',statusUnset:'No optional tracking choice has been saved.',
      body:`
        <section><h3>1. Information you provide</h3><p>The enquiry form and freight calculator run in your browser. ANSUDA's website does not store their contents. Submitting the enquiry form or using a WhatsApp button opens WhatsApp so that you can decide whether to send the message. WhatsApp then processes the message under its own privacy terms.</p></section>
        <section><h3>2. Optional Google Ads measurement</h3><p>Only after you accept, the site loads the Google tag for Google Ads account <code>AW-18604040787</code>. A WhatsApp button click or successful enquiry-form submission may then send a conversion event to Google. The event does not include your name, company, cargo details or WhatsApp message. Google may receive technical information such as the page URL, browser/device information and advertising identifiers.</p></section>
        <section><h3>3. Cookies and local storage</h3><p>Your tracking choice is kept for 180 days in a first-party preference cookie and local storage. If you accept, Google may set or read advertising measurement cookies such as <code>_gcl_*</code>. If you reject before accepting, the Google tag is not loaded and no tracking data is sent to Google.</p></section>
        <section><h3>4. Your choices</h3><p>You may accept or reject optional tracking and change your choice at any time using “Privacy & cookie settings” in the footer. Refusing tracking does not prevent WhatsApp contact, the enquiry form or freight calculations. Revoking consent stops new conversion events and removes accessible <code>_gcl_*</code> cookies from this site.</p></section>
        <section><h3>5. Recipients, transfers and retention</h3><p>When tracking is accepted, Google processes measurement data under its own terms and may process it outside your country. Google Ads retention is controlled in the advertiser account and by Google's policies. WhatsApp is a separate service. ANSUDA keeps only your consent preference on this site for 180 days.</p></section>
        <section><h3>6. Contact</h3><p>For privacy questions or requests, email <a href="mailto:jasper13250506198@gmail.com">jasper13250506198@gmail.com</a>. Effective date: 3 December 2026.</p></section>`
    },
    zh:{
      bannerTitle:'隐私与 Cookie',
      bannerText:'经您同意后，我们会使用可选的 Google Ads 衡量功能统计 WhatsApp 询价点击。拒绝追踪不会影响 WhatsApp、询价表单或运费计算器。',
      details:'查看隐私声明',reject:'拒绝可选追踪',accept:'同意追踪',settings:'隐私与 Cookie 设置',
      dialogTitle:'ANSUDA 隐私与 Cookie 声明',language:'English',close:'关闭',statusGranted:'当前已允许可选的 Google Ads 转化追踪。',statusDenied:'当前已拒绝可选的 Google Ads 转化追踪。',statusUnset:'尚未保存可选追踪选择。',
      body:`
        <section><h3>1. 您提供的资料</h3><p>询价表单和运费计算器均在您的浏览器内运行，ANSUDA 网站不会储存其中内容。提交询价表单或点击 WhatsApp 按钮只会打开 WhatsApp，由您决定是否发送信息；发送后，WhatsApp 将按其自身隐私条款处理信息。</p></section>
        <section><h3>2. 可选的 Google Ads 衡量</h3><p>只有在您同意后，网站才会加载 Google Ads 账号 <code>AW-18604040787</code> 的 Google tag。点击 WhatsApp 按钮或成功提交询价表单时，网站可能向 Google 发送转化事件。该事件不包含您的姓名、公司、货物资料或 WhatsApp 信息内容。Google 可能收到页面网址、浏览器/设备信息及广告标识符等技术资料。</p></section>
        <section><h3>3. Cookie 与本地储存</h3><p>您的追踪选择会通过第一方偏好 Cookie 和本地储存保存 180 天。同意后，Google 可能设置或读取 <code>_gcl_*</code> 等广告衡量 Cookie。如果您在同意前选择拒绝，Google tag 不会加载，也不会向 Google 发送追踪资料。</p></section>
        <section><h3>4. 您的选择</h3><p>您可以同意或拒绝可选追踪，并可随时通过页脚的“隐私与 Cookie 设置”更改选择。拒绝追踪不会妨碍 WhatsApp 联系、询价表单或运费计算。撤回同意后，网站会停止新的转化事件，并删除本站可访问的 <code>_gcl_*</code> Cookie。</p></section>
        <section><h3>5. 接收方、跨境处理与保留</h3><p>同意追踪后，Google 会按其自身条款处理衡量资料，并可能在您所在国家或地区之外处理。Google Ads 的资料保留期限由广告账号设置及 Google 政策决定。WhatsApp 属于独立服务。ANSUDA 仅在本站保存您的同意偏好 180 天。</p></section>
        <section><h3>6. 联系方式</h3><p>如有隐私问题或请求，请发送邮件至 <a href="mailto:jasper13250506198@gmail.com">jasper13250506198@gmail.com</a>。生效日期：2026 年 12 月 3 日。</p></section>`
    }
  };

  function renderInterface(){
    if(document.getElementById('ansudaPrivacyBanner'))return;
    const banner=document.createElement('section');
    banner.id='ansudaPrivacyBanner';
    banner.className='ansuda-privacy-banner';
    banner.setAttribute('aria-label','Privacy and cookie choices');
    banner.innerHTML='<div class="ansuda-privacy-copy"><strong data-privacy="bannerTitle"></strong><p data-privacy="bannerText"></p></div><div class="ansuda-privacy-actions"><button type="button" class="ansuda-privacy-link" data-privacy-action="details"></button><button type="button" class="ansuda-privacy-button ansuda-privacy-reject" data-privacy-action="reject"></button><button type="button" class="ansuda-privacy-button ansuda-privacy-accept" data-privacy-action="accept"></button></div>';

    const backdrop=document.createElement('div');
    backdrop.id='ansudaPrivacyBackdrop';
    backdrop.className='ansuda-privacy-backdrop';
    backdrop.hidden=true;
    backdrop.innerHTML='<div class="ansuda-privacy-dialog" role="dialog" aria-modal="true" aria-labelledby="ansudaPrivacyTitle"><div class="ansuda-privacy-dialog-head"><h2 id="ansudaPrivacyTitle"></h2><button type="button" class="ansuda-privacy-close" data-privacy-action="close" aria-label="Close">×</button></div><p class="ansuda-privacy-status" id="ansudaPrivacyStatus"></p><div class="ansuda-privacy-body" id="ansudaPrivacyBody"></div><div class="ansuda-privacy-dialog-actions"><button type="button" class="ansuda-privacy-link" data-privacy-action="language"></button><button type="button" class="ansuda-privacy-button ansuda-privacy-reject" data-privacy-action="reject"></button><button type="button" class="ansuda-privacy-button ansuda-privacy-accept" data-privacy-action="accept"></button><button type="button" class="ansuda-privacy-button" data-privacy-action="close"></button></div></div>';

    document.body.append(banner,backdrop);
    const footer=document.querySelector('.footer .wrap');
    if(footer){
      const settings=document.createElement('button');
      settings.type='button';
      settings.className='ansuda-privacy-settings';
      settings.dataset.privacyAction='details';
      footer.appendChild(settings);
    }
    document.addEventListener('click',handleAction);
    document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!backdrop.hidden)closeDialog()});
    backdrop.addEventListener('click',event=>{if(event.target===backdrop)closeDialog()});
    modalLanguage=pageLanguage();
    updateInterface();
  }

  function handleAction(event){
    const control=event.target instanceof Element?event.target.closest('[data-privacy-action]'):null;
    if(!control)return;
    const action=control.dataset.privacyAction;
    if(action==='accept'){applyChoice('granted');closeDialog()}
    if(action==='reject'){applyChoice('denied');closeDialog()}
    if(action==='details')openDialog();
    if(action==='close')closeDialog();
    if(action==='language'){modalLanguage=modalLanguage==='en'?'zh':'en';updateInterface()}
  }

  function updateInterface(){
    const banner=document.getElementById('ansudaPrivacyBanner');
    if(!banner)return;
    const language=pageLanguage();
    const bannerCopy=copy[language];
    banner.hidden=choice!=='unset';
    for(const element of banner.querySelectorAll('[data-privacy]'))element.textContent=bannerCopy[element.dataset.privacy];
    banner.querySelector('[data-privacy-action="details"]').textContent=bannerCopy.details;
    banner.querySelector('[data-privacy-action="reject"]').textContent=bannerCopy.reject;
    banner.querySelector('[data-privacy-action="accept"]').textContent=bannerCopy.accept;
    const settings=document.querySelector('.ansuda-privacy-settings');
    if(settings)settings.textContent=bannerCopy.settings;

    const dialogCopy=copy[modalLanguage];
    const title=document.getElementById('ansudaPrivacyTitle');
    if(!title)return;
    title.textContent=dialogCopy.dialogTitle;
    document.getElementById('ansudaPrivacyBody').innerHTML=dialogCopy.body;
    document.getElementById('ansudaPrivacyStatus').textContent=dialogCopy[choice==='granted'?'statusGranted':choice==='denied'?'statusDenied':'statusUnset'];
    const dialog=document.getElementById('ansudaPrivacyBackdrop');
    dialog.querySelector('[data-privacy-action="language"]').textContent=dialogCopy.language;
    dialog.querySelector('[data-privacy-action="reject"]').textContent=dialogCopy.reject;
    dialog.querySelector('[data-privacy-action="accept"]').textContent=dialogCopy.accept;
    dialog.querySelectorAll('[data-privacy-action="close"]').forEach((button,index)=>{if(index)button.textContent=dialogCopy.close;button.setAttribute('aria-label',dialogCopy.close)});
  }

  function openDialog(){
    const backdrop=document.getElementById('ansudaPrivacyBackdrop');
    if(!backdrop)return;
    lastFocusedElement=document.activeElement;
    modalLanguage=pageLanguage();
    updateInterface();
    backdrop.hidden=false;
    document.body.classList.add('ansuda-privacy-open');
    backdrop.querySelector('.ansuda-privacy-close').focus();
  }

  function closeDialog(){
    const backdrop=document.getElementById('ansudaPrivacyBackdrop');
    if(!backdrop||backdrop.hidden)return;
    backdrop.hidden=true;
    document.body.classList.remove('ansuda-privacy-open');
    if(lastFocusedElement&&typeof lastFocusedElement.focus==='function')lastFocusedElement.focus();
  }

  window.AnsudaPrivacyConsent={
    googleTagId,
    getStatus:()=>choice,
    hasAdsConsent:()=>choice==='granted',
    setChoice:value=>applyChoice(value),
    openSettings:openDialog
  };

  if(choice==='granted')applyChoice('granted',{persist:false});
  else if(choice==='denied')applyChoice('denied',{persist:false});

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',renderInterface,{once:true});
  else renderInterface();
  new MutationObserver(()=>{if(document.getElementById('ansudaPrivacyBanner'))updateInterface()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
