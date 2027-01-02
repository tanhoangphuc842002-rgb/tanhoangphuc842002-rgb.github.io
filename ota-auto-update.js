/* Public catalog includes encrypted application ZIPs only, never full HEX. */
(() => {
 'use strict';
 const base=new URL('.',document.currentScript.src||location.href);
 const check=document.getElementById('auto-update-check'),note=document.getElementById('auto-update-status');
 let busy=false,pending=null;
 const productModels={ce213:0x0211,noce213:0x0212,ce290:0x0291,noce290:0x0292};
 function current(profile=nrf52PanelProfile){
if(typeof deviceProtocol==='undefined'||deviceProtocol!==PROTOCOL_NRF52||!gattServer?.connected)return null;
  // The inspected signed OTA245 release is uniquely no CE 2.9 (model 0x0292).
  // Never override an explicit panel marker or infer a shared/unknown version.
  if(nrf52FirmwareVersion===245&&profile==null){
   if(typeof nrf52ModelId!=='undefined'&&nrf52ModelId!==2)return null;
   return {id:'noce290',model:productModels.noce290,profile:0x29,device:bleDevice?.id,version:245};
  }
  let id=null;
  if(profile===0x21){
   const ce=[127,128,129,130,131,137,139,141,143,149,151,153,155,159,161,163,165,174,178,179,180,181,185,189,193,197,199,203,205,209,213,217,219,223,227,228,232,236,242,246,250,254,256,257,258,259,260,261],nc=[132,138,140,142,144,150,152,154,156,160,162,164,166,175,182,186,190,194,198,200,204,206,210,214,218,220,224,229,233,237,243,247,251,255,256,257,258,259,260,261];
   id=ce.includes(nrf52FirmwareVersion)?'ce213':nc.includes(nrf52FirmwareVersion)?'noce213':null;
  }else if(profile===0x29){
   id=[133,135,145,147,157,167,170,172,176,183,187,191,195,207,211,215,221,225,230,234,238,244,248,252,254,256,257,258,259,260,261,262,263,264,266,268,270,272,274,276,278,279,280,281,282,283,284,285,286,287,288,289,290,291,292].includes(nrf52FirmwareVersion)?'ce290':[136,146,148,158,168,171,173,177,184,188,192,196,208,212,216,222,226,231,235,239,240,241,245,249,253,255,256,257,258,259,260,261,262,263,264,266,268,270,272,274,276,278,279,280,281,282,283,284,285,286,287,288,289,290,291,292].includes(nrf52FirmwareVersion)?'noce290':null;
  }
  if([256,257,258,259,260,261,262,263,264,266,268,270,272,274,276,278,279,280,281,282,283,284,285,286,287,288,289,290,291,292].includes(nrf52FirmwareVersion))id=profile===33?([256,258,260,262,264,266,268,270,272,274,276,278,280,282,283,285,287,289,291].includes(nrf52FirmwareVersion)?'ce213':'noce213'):profile===41?([256,258,260,262,264,266,268,270,272,274,276,278,280,282,283,285,287,289,291].includes(nrf52FirmwareVersion)?'ce290':'noce290'):null;
  if([279,280,281,282,283,284,285,286,287,288,289,290,291,292].includes(nrf52FirmwareVersion))id=profile===33?({279:'noce213',286:'noce213',282:'ce213',285:'ce213'}[nrf52FirmwareVersion]||null):profile===41?({280:'ce290',281:'noce290',283:'ce290',287:'ce290',284:'noce290',288:'noce290'}[nrf52FirmwareVersion]||null):null;
  if(nrf52FirmwareVersion>=289&&nrf52FirmwareVersion<=373){const fresh={289:['ce213',33],290:['noce213',33],291:['ce290',41],292:['noce290',41],293:['ce213',33],294:['noce213',33],295:['ce290',41],296:['noce290',41],297:['ce213',33],298:['noce213',33],299:['ce290',41],300:['noce290',41],318:['ce213',33],319:['noce213',33],320:['ce290',41],321:['noce290',41],332:['ce213',33],333:['noce213',33],334:['ce290',41],335:['noce290',41],336:['ce213',33],354:['ce213',33],358:['ce213',33],362:['ce213',33],370:['ce213',33],337:['noce213',33],355:['noce213',33],359:['noce213',33],363:['noce213',33],371:['noce213',33],338:['ce290',41],356:['ce290',41],360:['ce290',41],364:['ce290',41],372:['ce290',41],339:['noce290',41],357:['noce290',41],361:['noce290',41],365:['noce290',41],373:['noce290',41]}[nrf52FirmwareVersion];id=fresh&&profile===fresh[1]?fresh[0]:null;}
  return id?{id,model:productModels[id],profile,device:bleDevice?.id,version:(typeof nrf52ReportedFirmwareVersion==='number' && nrf52ReportedFirmwareVersion) || nrf52FirmwareVersion}:null;
 }
 const say=s=>{note.textContent=s;};
 function unrecognizedMessage(){
  if(typeof deviceProtocol==='undefined'||deviceProtocol!==PROTOCOL_NRF52||!gattServer?.connected)
   return 'Hãy kết nối đồng hồ 2.13 hoặc 2.9 để kiểm tra. Với màn 7.5, hãy mở mục Đồng hồ 7.5 và kết nối tại đó.';
  const version=typeof nrf52FirmwareVersion==='number'&&Number.isInteger(nrf52FirmwareVersion)&&nrf52FirmwareVersion>0?nrf52FirmwareVersion:'chưa đọc được';
  const profile=typeof nrf52PanelProfile==='number'&&Number.isInteger(nrf52PanelProfile)?'0x'+nrf52PanelProfile.toString(16).toUpperCase():'chưa nhận được';
  const panel=nrf52PanelProfile===0x21?'2.13':nrf52PanelProfile===0x29?'2.9':'chưa xác định';
  return 'Chưa nhận diện được đồng hồ. Hãy kết nối lại. Nếu vẫn gặp lỗi, liên hệ nơi bán để nhận đúng tệp cập nhật.';
 }
 async function read(url){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
  try{const r=await fetch(url,{cache:'no-store',signal:controller.signal});if(!r.ok)throw Error('Không tải được gói cập nhật.');return await r.arrayBuffer();}
  finally{clearTimeout(timer);}
 }
 async function retryCe290Identification(){
  if(nrf52PanelProfile!=null||!gattServer?.connected||!epdCharacteristic||
     (nrf52ModelDetected&&nrf52ModelId!==2)||current(0x29)?.id!=='ce290')return null;
  const channel=epdCharacteristic,device=bleDevice;
  const sameDevice=()=>bleDevice===device&&epdCharacteristic===channel&&!!gattServer?.connected;
  say('Đang đọc lại thông tin màn hình từ đồng hồ…');
  try{
   await channel.stopNotifications();
   if(!sameDevice())return null;
   await channel.startNotifications();
   for(let attempt=0;attempt<8&&sameDevice()&&nrf52PanelProfile==null;attempt++)
    await new Promise(resolve=>setTimeout(resolve,150));
   return sameDevice()&&nrf52PanelProfile===0x29?current():null;
  }catch(error){
   if(sameDevice()&&typeof addLog==='function')addLog('Chưa đọc lại được thông tin màn hình: '+error.message);
   return null;
  }
 }
 async function prepare(){
  if(busy||window.EpdDfuBusy?.()||window.VNDataBusy?.()||window.countdownOperationBusy)return;
  if(!gattServer?.connected&&window.Original75Auto?.identity())return window.Original75Auto.prepare();
  busy=true;check.disabled=true;
  try{
   if(gattServer?.connected)window.EpdDfu.unload();
   const identity=current()||await retryCe290Identification();
   if(!identity){say(unrecognizedMessage());return;}
   pending=null;
   for(const id of ['dfu-file','dfu-start-button','dfu-new-device-button']){const el=document.getElementById(id);if(el)el.disabled=true;}
   say('Đang kiểm tra bản cập nhật phù hợp cho đồng hồ…');
   const cat=JSON.parse(new TextDecoder().decode(await read(new URL('update-catalog.json',base))));
   if(cat.schema!==1||!Array.isArray(cat.products))throw Error('Danh sách cập nhật không hợp lệ.');
   const matches=cat.products.filter(p=>p.id===identity.id);if(matches.length!==1)throw Error('Chưa có bản tự động cho loại đồng hồ này. Hãy dùng file được cung cấp.');
   const p=matches[0],model=identity.model;
   if(p.model!==model||p.resource_profile!==identity.profile||!Number.isInteger(p.version)||p.version<1||p.version>4294967295||!/^updates\/[a-zA-Z0-9_.-]+\.zip$/.test(p.url)||!/^[0-9a-f]{64}$/.test(p.sha256))throw Error('Thông tin gói cập nhật không phù hợp.');
   if(identity.version>=p.version){say('Đồng hồ đang dùng bản mới nhất. Nếu màn hình chưa hiển thị lịch, hãy chọn Khôi phục đồng hồ.');return;}
   const bytes=await read(new URL(p.url,base)),digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
   if([...digest].map(v=>v.toString(16).padStart(2,'0')).join('')!==p.sha256)throw Error('Gói tải xuống chưa đầy đủ hoặc đã bị thay đổi.');
   const now=current();if(!now||now.id!==identity.id||now.device!==identity.device||now.version!==identity.version)throw Error('Thiết bị đã đổi. Kết nối lại đúng đồng hồ và kiểm tra lần nữa.');
   if(!await window.EpdDfu.load(bytes,p.label))throw Error('Chưa kiểm tra được gói cập nhật.');
   const info=window.EpdDfu.info();if(!info||info.model!==p.model||info.version!==p.version){window.EpdDfu.unload();throw Error('Gói không khớp danh sách cập nhật.');}
   pending={...identity,target:p.version,model:p.model,sent:false};
   say('Đã chọn đúng bản cho '+p.label+'. Bấm Bắt đầu cập nhật bên dưới; khi được yêu cầu, bấm tiếp và chọn DfuTarg.');
  }catch(e){say((location.protocol==='file:'?'Hãy mở trang GitHub để tải bản tự động, hoặc chọn file ZIP bên dưới. ':'Chưa kiểm tra được bản cập nhật. Thử lại hoặc chọn file ZIP bên dưới. ')+(e.name==='AbortError'?'Kết nối tải file quá chậm.':e.message));}
  finally{busy=false;check.disabled=false;window.EpdDfu.refresh?.();}
 }
 check.addEventListener('click',prepare);
 window.addEventListener('dh-ota-reset',e=>{pending=null;if(typeof e.detail==='string')say(e.detail);});
 const setupAfterUpdate=(model,version)=>(({529:574,530:575,657:576,658:577})[model]===version||({530:596,658:597})[model]===version)&&Number.isInteger(version);
 function remindSetup(confirmed){
  const en=(window.EpdWebsiteI18n?.current?.()||document.documentElement.lang)==='en';
  const text=en
   ? (confirmed?'Update confirmed. ':'Update sent. Wait for the clock to restart, then reconnect and check the version. ')+'Select “Set up clock” once and wait for setup to finish to use all features.'
   : (confirmed?'Đồng hồ đã cập nhật thành công. ':'Đã gửi bản cập nhật. Chờ đồng hồ khởi động lại, rồi kết nối và kiểm tra phiên bản. ')+'Để sử dụng đầy đủ các chức năng, hãy bấm “Cài đặt đồng hồ” một lần và chờ thông báo hoàn tất.';
  say(text);
  const status=document.getElementById('dfu-status');
  if(status)status.textContent=text;
 }
 window.addEventListener('dh-ota-sent',e=>{
  if(setupAfterUpdate(e.detail?.model,e.detail?.version)){
   if(pending&&e.detail.model===pending.model&&e.detail.version===pending.target)pending.sent=true;
   remindSetup(false);
   return;
  }
  if(pending&&e.detail?.model===pending.model&&e.detail?.version===pending.target){pending.sent=true;say([318,319,320,321,332,333,334,335,336,337,338,339].includes(pending.target)?'Đã gửi phần mềm. Khi đồng hồ khởi động lại, kết nối rồi bấm Cài đặt đồng hồ để nhận bộ số đậm của Lịch tháng.':'Đã gửi phần mềm. Chờ đồng hồ khởi động rồi kết nối lại. Dữ liệu tiếng Việt đã có sẽ được giữ; chỉ cần cài nếu màn hiện NO DATA.');}
 });
 setInterval(()=>{
  if(!pending?.sent||busy)return;const c=current();if(!c)return;
  if(c.device!==pending.device||c.id!==pending.id){say('Đang kết nối một đồng hồ khác. Hãy kết nối lại đồng hồ vừa cập nhật để kiểm tra.');return;}
  if(c.version!==pending.target){say('Chưa nhận được đúng bản mới từ đồng hồ. Kiểm tra kết nối và thử lại; chưa xác nhận cập nhật thành công.');return;}
  if(setupAfterUpdate(c.model,c.version)){pending=null;remindSetup(true);return;}
  say('Đồng hồ đã chạy đúng phần mềm mới. Nếu màn hình hiện NO DATA, bấm Khôi phục đồng hồ bên dưới; chưa cần cài lại toàn bộ dữ liệu.');pending=null;
 },1500);
 window.EpdAutoUpdate={prepare,current,busy:()=>busy||!!window.Original75Auto?.busy()};
})();
