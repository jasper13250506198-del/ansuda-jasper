'use strict';

(function initializeWhatsAppConversionTracking(){
  const conversionId='AW-18604040787';
  const conversionLabel='k8l1CIvD1sMdENPEjKdF';
  const conversionDestination=`${conversionId}/${conversionLabel}`;
  const whatsappHost='wa.me';
  const whatsappPath='/8613250506198';
  const handledEvents=new WeakSet();

  function hasConsent(){
    return Boolean(window.AnsudaPrivacyConsent&&window.AnsudaPrivacyConsent.hasAdsConsent());
  }

  function isAnsudaWhatsAppLink(link){
    if(!link||link.getAttribute('aria-disabled')==='true')return false;
    try{
      const destination=new URL(link.href,window.location.href);
      return destination.protocol==='https:'&&destination.hostname===whatsappHost&&destination.pathname===whatsappPath;
    }catch(_error){
      return false;
    }
  }

  function reportConversion(){
    try{
      if(!hasConsent()||typeof window.gtag!=='function')return false;
      window.gtag('event','conversion',{
        send_to:conversionDestination,
        event_callback:function(){}
      });
      return true;
    }catch(_error){
      return false;
    }
  }

  window.gtag_report_conversion=function(_url){
    return reportConversion();
  };

  document.addEventListener('click',function(event){
    if(handledEvents.has(event))return;
    const link=event.target instanceof Element?event.target.closest('a[href]'):null;
    if(!isAnsudaWhatsAppLink(link))return;
    handledEvents.add(event);
    reportConversion();
  },true);

  document.addEventListener('submit',function(event){
    if(handledEvents.has(event)||event.target.id!=='quoteForm')return;
    handledEvents.add(event);
    reportConversion();
  },true);
})();
