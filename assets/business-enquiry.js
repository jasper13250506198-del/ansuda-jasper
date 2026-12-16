document.addEventListener('DOMContentLoaded',()=>{
  document.querySelectorAll('[data-business-enquiry]').forEach(form=>{
    const link=form.querySelector('[data-whatsapp-link]');
    if(!link)return;
    const value=name=>(form.elements.namedItem(name)?.value||'').trim();
    const update=()=>{
      const zh=document.documentElement.lang.toLowerCase().startsWith('zh');
      const notProvided=zh?'未提供':'Not provided';
      const lines=zh?[
        '你好 Jasper，我想咨询中国到新加坡的企业货运报价。',
        `公司名称（选填）：${value('company')||notProvided}`,
        `货物类型：${value('cargo')||notProvided}`,
        `货物尺寸：${value('dimensions')||notProvided}`,
        `重量及数量：${value('weightQuantity')||notProvided}`,
        `中国采购地点：${value('chinaLocation')||notProvided}`,
        `新加坡派送地址：${value('singaporeAddress')||notProvided}`,
        `预计出货时间：${value('shipmentTime')||notProvided}`
      ]:[
        'Hi Jasper, I would like a business shipping quote from China to Singapore.',
        `Company (optional): ${value('company')||notProvided}`,
        `Cargo type: ${value('cargo')||notProvided}`,
        `Cargo dimensions: ${value('dimensions')||notProvided}`,
        `Weight and quantity: ${value('weightQuantity')||notProvided}`,
        `Sourcing location in China: ${value('chinaLocation')||notProvided}`,
        `Delivery address in Singapore: ${value('singaporeAddress')||notProvided}`,
        `Expected shipping time: ${value('shipmentTime')||notProvided}`
      ];
      link.href='https://wa.me/8613250506198?text='+encodeURIComponent(lines.join('\n'));
    };
    form.addEventListener('input',update);
    form.addEventListener('change',update);
    form.addEventListener('submit',event=>{event.preventDefault();update();link.click()});
    update();
  });
});
