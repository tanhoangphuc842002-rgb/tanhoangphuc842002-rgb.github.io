/* Dual Nordic DFU: private encrypted applications and existing legacy packages.
 * Public key only; ciphertext stays encrypted until the device bootloader.
 * Based on Web Bluetooth DFU by Rob Moran, retained MIT library alongside. */
(() => {
 'use strict';
 const ids=['file','start-button','new-device-button','clear-log-button','package-info','progress','status','log'];
 const ui=Object.fromEntries(ids.map(n=>[n,document.getElementById('dfu-'+n)]));
 const recovery=document.getElementById('resume75');
 const service='0000fe59-0000-1000-8000-00805f9b34fb';
 let busy=false,waiting=false,images=null,meta=null,info=null,phase=0,device=null,appOwner=null,generation=0;

 const details=[];
 function friendly(value){
  const s=String(value);
  if(/GATT|NetworkError|NotSupportedError|Connection attempt failed|disconnected|TimeoutError|Unable to find|InvalidStateError|NotFoundError/i.test(s))return 'Kết nối bị gián đoạn. Giữ nguyên pin và đặt đồng hồ gần máy.';
  if(/connected to|characteristic|found DFU|notification|sent DFU|bootloader|byte|[0-9]+\/[0-9]+|\bCRC\b|\bMTU\b|Watchdog|Bộ nạp|Mã thiết bị|mã phiên bản|^Bước |^Máy đã kết nối lại/i.test(s))return '';
  if(/chưa hỗ trợ OTA|cần file cập nhật mã hóa/.test(s))return 'Gói này chưa phù hợp với đồng hồ. Hãy liên hệ nơi bán để được hỗ trợ.';
  if(/^[a-zA-Z]+ (object|error|operation|failed)|DOMException|TypeError|SecurityError|NotAllowedError|Operation not permitted/i.test(s))return 'Chưa hoàn tất. Hãy kiểm tra kết nối và gửi nhật ký cho nơi bán nếu cần.';
  return s.replace(/\bOTA\b/g,'cập nhật').replace(/\bfirmware\b/gi,'phần mềm').replace(/\bDFU\b/g,'chế độ cập nhật').replace('sang chế độ cập nhật. Bấm nút lần nữa','sang chế độ cập nhật. Bấm Tiếp tục');
 }
 const status=s=>{ui.status.textContent=friendly(s)||'Đang kiểm tra cập nhật…';};
 function log(s){
  const stamp='['+new Date().toLocaleTimeString('vi-VN')+'] ';
  details.push(stamp+s);
  const msg=friendly(s);if(!msg)return;
  ui.log.value+=stamp+msg+'\n';ui.log.scrollTop=ui.log.scrollHeight;
 }
 let original=null, dfuId='', priorVersion=null, pending=null;
 const verifyBtn=document.createElement('button');
 verifyBtn.type='button';verifyBtn.textContent='Kiểm tra lại đồng hồ';verifyBtn.hidden=true;ui.status.after(verifyBtn);
 const report=document.getElementById('save75Log');
 report.onclick=()=>{const a=document.createElement('a');a.download='Nhat-ky-7.5-'+Date.now()+'.txt';a.href=URL.createObjectURL(new Blob([details.join('\n')],{type:'text/plain;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);};
 function verified(id,v){
  if(!pending||!id||id!==pending.id)return false;
  log('Máy đã kết nối lại · mã phiên bản '+v);
  if(v!==126){status('Chưa xác nhận được v5.68. Vui lòng kiểm tra lại đồng hồ.');return false;}
  pending=null;verifyBtn.hidden=true;ui.progress.value=100;
  status('Đã xác nhận đồng hồ chạy v5.68.');log('Đã xác nhận v5.68 trên đúng đồng hồ.');return true;
 }
 window.addEventListener('verified75',e=>verified(e.detail.id,e.detail.version));
 function awaitApp(sent){
  ui.progress.value=99;
  if(sent?.model!==0x0752||sent.version!==78||!original?.id){
   status('Đã gửi. Kết nối lại đúng đồng hồ và kiểm tra phiên bản đang chạy.');return;
  }
  pending={id:original.id};verifyBtn.hidden=false;
  status('Chờ '+original.name+' khởi động rồi bấm Kiểm tra lại đồng hồ.');
 }
 verifyBtn.onclick=async()=>{
  if(!pending||busy)return;
  const target=original;let opened=false;busy=true;controls();verifyBtn.disabled=true;
  try{
   if(!target.gatt.connected){await timeout(target.gatt.connect());opened=true;}
   const svc=await timeout(target.gatt.getPrimaryService('62750001-d828-918d-fb46-b6c11c675aec'));
   const ch=await timeout(svc.getCharacteristic('62750003-d828-918d-fb46-b6c11c675aec'));
   verified(target.id,(await timeout(ch.readValue())).getUint8(0));
  }catch(e){log(message(e));status('Chưa đọc được phiên bản. Chờ đồng hồ khởi động rồi kiểm tra lại.');}
  finally{if(opened&&target.gatt.connected)target.gatt.disconnect();busy=false;verifyBtn.disabled=false;controls();}
 };
 function forget(){original=pending=priorVersion=null;dfuId='';verifyBtn.hidden=true;}
 async function diagnostics(dfu,caps){
  log('Mã thiết bị '+caps.model.toString(16)+' · phiên bản đã lưu '+caps.version);
  try{
   const a=await dfu.sendControl([6,0xe2]);
   if(a.byteLength!==12||a.getUint32(0,true)!==0x31523735)throw Error('Phản hồi chẩn đoán không hợp lệ.');
   const n=a.getUint32(4,true);
   caps.r2=!!(n&128);
   const reset=a.getUint32(8,true);
   log('Bộ nạp '+(caps.r2?'R2/R3':'R1')+' · bản ghi '+(n>>>8)+' · cờ '+(n&7)+' · mã khởi động '+reset+
    (caps.r2?' · Watchdog '+(n&8?'đang chạy':'đang tắt'):'')+(reset&2?' · có cờ Watchdog':''));
  }catch(e){
   if(!/Data object does not match|Unsupported type|Command not supported|Invalid object/i.test(message(e)))throw e;
   log('Bộ nạp cũ, không có nhật ký R2.');
  }
 }
 function connectedApp(){
  // Bind packages on the shared small-clock web. The standalone 7.5 flow owns its own selection.
  return window.EpdAutoUpdate&&typeof gattServer!=='undefined'&&gattServer?.connected&&
    typeof bleDevice!=='undefined'&&bleDevice?.gatt?.connected?bleDevice:null;
 }
 function samePeer(first,second){return first===second||!!first?.id&&first.id===second?.id;}
 function packageConflict(){
  const app=window.EpdAutoUpdate?.current?.();
  if(!app||!info)return '';
  if(app.model!==info.model)return 'Gói dành cho loại đồng hồ khác. Hãy kiểm tra lại bản cập nhật.';
  if(app.version>=info.version)return 'Cần chọn gói mới hơn phần mềm đang chạy trên đồng hồ.';
  return '';
 }
 function clearSelection(){
  images=meta=info=appOwner=null;waiting=false;phase=0;
  ui.file.value='';ui['package-info'].textContent='Chưa chọn gói cập nhật.';
  ui['start-button'].textContent='Bắt đầu cập nhật';ui.progress.value=0;
 }
 function controls(){
  if(!busy&&images){
   const app=connectedApp();
   const changed=appOwner&&(app?!samePeer(appOwner,app):!waiting);
   const conflict=changed?'Kết nối đồng hồ đã thay đổi. Hãy kiểm tra lại bản cập nhật.':packageConflict();
   if(conflict){
    clearSelection();status(conflict);
    window.dispatchEvent?.(new CustomEvent('dh-ota-reset',{detail:conflict}));
   }
   else if(app&&!appOwner)appOwner=app;
  }
  if(recovery)recovery.disabled=busy||!images||info?.model!==0x0752;
  ui.file.disabled=busy;ui['start-button'].disabled=busy||!images;
  ui['new-device-button'].disabled=busy||!images;ui['clear-log-button'].disabled=busy;
 }
 const message=e=>e?.message||String(e);
 function release(){if(device?.gatt?.connected)device.gatt.disconnect();device=null;}
 function reset(clearApp=false){
  if(busy||(clearApp&&window.EpdAutoUpdate?.busy()))return;release();
  forget();if(clearApp){clearSelection();}
  if(clearApp&&typeof bleDevice!=='undefined'&&bleDevice){
   try{if(typeof disconnect==='function')bleDevice.removeEventListener('gattserverdisconnected',disconnect);}catch(_){}
   try{if(bleDevice.gatt?.connected)bleDevice.gatt.disconnect();}catch(_){}
   bleDevice=null;if(typeof resetVariables==='function')resetVariables();
   const button=document.getElementById('connectbutton');if(button)button.textContent=typeof t==='function'?t('Scan Devices'):'Quét thiết bị';
  }
  waiting=false;phase=0;ui.progress.value=0;ui['start-button'].textContent='Bắt đầu cập nhật';status(images?'Sẵn sàng chọn đồng hồ khác.':'Hãy chọn file cập nhật .zip.');controls();window.dispatchEvent?.(new CustomEvent('dh-ota-reset'));
 }
 function timeout(p,ms=15000){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new DOMException('Hết thời gian chờ phản hồi.','TimeoutError')),ms);})]).finally(()=>clearTimeout(timer));}
 const alreadyExecuted=e=>/Operation not permitted|Operation is not permitted/i.test(message(e));
 const gattUnknown=e=>e?.name==='NotSupportedError' && /GATT (?:Error )?Unknown/i.test(message(e));
 const retryLink=e=>['NetworkError','NotFoundError','InvalidStateError','TimeoutError'].includes(e?.name)||
   gattUnknown(e)||/Unable to find DFU service|No services matching|GATT Server is disconnected|Connection attempt failed/i.test(message(e));
 const uncertain='Chưa xác nhận được khối cuối. Kết nối lại đồng hồ và kiểm tra phiên bản trước khi thử lại. Nếu vẫn thấy DfuTarg, dùng đúng tệp để khôi phục.';
 function createDfu(){
  SecureDfu.SERVICE_UUID=service;
  const dfu=new SecureDfu(CRC32.buf,navigator.bluetooth,14),control=dfu.sendControl.bind(dfu);
  // Propagate rejected writes directly. Never blindly repeat an EXECUTE.
  dfu.sendOperation=function(ch,op,extra){
   return new Promise((resolve,reject)=>{
    const bytes=new Uint8Array(op.length+(extra?.byteLength||0));
    bytes.set(op);if(extra)bytes.set(new Uint8Array(extra),op.length);
    this.notifyFns[op[0]]={resolve,reject};
    ch.writeValue(bytes).catch(reject);
   });
  };
  dfu.sendControl=(op,...args)=>{
   dfu.step=({1:'tạo khối',3:'kiểm tra khối',4:'ghi khối',6:'đọc trạng thái'})[op[0]]||'kết nối';
   return timeout(control(op,...args),dfu.finalizing?45000:15000);
  };
  dfu.transfer=async function(data,kind,select,create){
   const ack=await this.sendControl(select);
   if(ack.byteLength!==12)throw Error('Không xác định được trạng thái vùng nạp.');
   const max=ack.getUint32(0,true),crc=ack.getInt32(8,true);let offset=ack.getUint32(4,true);
   if(!max||max>0x100000)throw Error('Thông tin vùng nạp không hợp lệ.');
   const matches=offset<=data.byteLength&&this.checkCrc(data.slice(0,offset),crc);
   if(kind==='init'){
    // A different cached command is replaced through Nordic CREATE_COMMAND.
    // Never mix its resume offset with this package's signed init packet.
    if(!matches){if(offset)throw Error('Đồng hồ còn gói khác chưa hoàn tất. Dừng để kiểm tra.');offset=0;}
    if(offset===data.byteLength){log("Thông tin cập nhật đã khớp.");try{await this.sendControl([4]);}catch(e){if(!alreadyExecuted(e))throw e;}return;}
   }else{
    if(offset>data.byteLength)throw Error('Thông tin vùng nạp không hợp lệ.');
    if(offset&&!matches)throw Error('Dữ liệu của lần cập nhật trước không khớp file đang chọn. Hãy chọn lại đúng file hoặc liên hệ hỗ trợ.');
   }
   this.kind=kind;
   if(kind==='firmware'){
    this.confirmed=offset;
    if(offset===data.byteLength)this.finalizing=true;
   }
   this.progress=n=>this.dispatchEvent('progress',{object:kind,totalBytes:data.byteLength,currentBytes:n});
   log('Đã đối chiếu '+offset+'/'+data.byteLength+' byte · '+kind);
   this.progress(offset);await this.transferObject(data,create,max,offset);
  };
  dfu.transferObject=async function(data,create,max,offset){
   // Commit a complete but unexecuted object before resuming. An already
   // executed object alone may return OPERATION_NOT_PERMITTED; other failures
   // are never swallowed. Partial objects are completed before recreating.
   if(offset&&(offset%max===0||offset===data.byteLength)){
    try{await this.sendControl([4]);}catch(e){if(!alreadyExecuted(e))throw e;}
   }
   let begin=offset-offset%max;
   if(offset%max===0)begin=offset;
   if(offset===data.byteLength)return;
   while(begin<data.byteLength){
    const end=Math.min(begin+max,data.byteLength),size=new DataView(new ArrayBuffer(4));size.setUint32(0,end-begin,true);
    let success=false;
    for(let attempt=0;attempt<3;attempt++){
     const resume=attempt===0&&offset>begin&&offset<end;
     if(!resume){await this.sendControl(create,size.buffer);await this.delayPromise(100);}
     this.step='gửi dữ liệu';
     const pos=resume?offset:begin;
     await timeout(this.transferData(data.slice(pos,end),pos),Math.max(30000,Math.ceil((end-pos)/4096)*45000));
     const ack=await this.sendControl([3]);
     if(ack.byteLength!==8||ack.getUint32(0,true)!==end||!this.checkCrc(data.slice(0,end),ack.getInt32(4,true))){
      if(attempt===2)throw Error('Kiểm tra dữ liệu chưa đạt sau nhiều lần thử. Đã dừng cập nhật; hãy kết nối lại và thử cùng file.');
      log('Đang gửi lại phần dữ liệu chưa được xác nhận.');continue;
     }
     if(this.kind==='firmware'&&end===data.byteLength){
      this.finalizing=true;status('Chờ xác nhận khối cuối. Giữ nguyên pin và cửa sổ web.');
     }
     await this.sendControl([4]);
     if(this.kind==='firmware'){this.confirmed=end;log('Đã xác nhận '+end+'/'+data.byteLength+' byte.');}
     success=true;break;
    }
    if(!success)throw Error('Chưa ghi xong vùng dữ liệu.');
    begin=end;offset=end;
   }
  };
  dfu.addEventListener('log',e=>log(e.message));
  dfu.addEventListener('progress',e=>{ui.progress.value=e.object==='init'?0:e.totalBytes?Math.min(99,100*e.currentBytes/e.totalBytes):0;if(e.object==='init'){status('Đang gửi thông tin cập nhật…');return;}status('Đang gửi '+(e.object==='init'?'thông tin cập nhật':'phần mềm')+': '+Math.round(ui.progress.value)+'%');});
  return dfu;
 }
 async function load(buffer,name='update.zip'){
  if(busy)throw Error('Đang cập nhật. Chờ hoàn tất trước khi chọn file khác.');
  forget();const token=++generation,owner=connectedApp();
  images=info=meta=appOwner=null;phase=0;waiting=false;release();busy=true;controls();ui.progress.value=0;
  try{
   const pkg=await new SecureDfuPackage(buffer).load(),manifest=JSON.parse(await pkg.zipFile.file('manifest.json').async('string'));
   const base=await pkg.getBaseImage(),app=await pkg.getAppImage();
   if(!base&&!app)throw Error('File không chứa dữ liệu cập nhật.');
   const encrypted=manifest.dh_encrypted_ota;
   if(encrypted){
    if(encrypted.format!=='DHE1'||base||!app||Object.keys(manifest.manifest).length!==1||app.imageData.byteLength>(encrypted.model_id===0x0752?0x11000:encrypted.model_id===0x0751?0x10000:0xd000)||app.initData.byteLength>256)throw Error('Gói mã hóa không hợp lệ.');
    info=await DHOtaVerify(app,encrypted);meta=encrypted;
   }else{
    for(const image of [base,app].filter(Boolean))if(DHOtaInspect(image))throw Error('Gói mã hóa thiếu thông tin xác thực. Đã dừng trước khi gửi.');
   }
   if(token!==generation)return false;
   if(owner&&!samePeer(owner,connectedApp()))throw Error('Đồng hồ đã đổi trong khi kiểm tra gói. Hãy kiểm tra lại bản cập nhật.');
   const conflict=packageConflict();if(conflict)throw Error(conflict);
   appOwner=owner;
   images=[base,app].filter(Boolean);ui['package-info'].textContent=(info?.model===0x0752&&info.version===78?'Đồng hồ 7.5 v5.68':name);
   ui['start-button'].textContent='Bắt đầu cập nhật';status('Gói đã sẵn sàng. Bấm Bắt đầu cập nhật.');log('Đã kiểm tra gói cập nhật.');return true;
  }catch(e){clearSelection();ui['package-info'].textContent='Chưa có gói hợp lệ.';status('Chưa tải được gói: '+message(e));log(message(e));return false;}
  finally{busy=false;controls();}
 }
 async function probe(dfu){
  let caps;
  try{caps=await dfu.sendControl([6,0xe1]);}
  catch(e){
   // The Nordic library maps the old bootloader's unsupported SELECT object
   // to INVALID_OBJECT. Network/timeouts must not be mistaken for legacy.
   if(/Data object does not match the firmware and hardware requirements|Unsupported type|Command not supported/i.test(message(e)))return null;
   throw e;
  }
  if(caps.byteLength!==12||caps.getUint32(0,true)!==0x31454844)throw Error('Không xác định được loại cập nhật của thiết bị. Đã dừng trước khi ghi.');
  return {model:caps.getUint32(4,true)&65535,keyId:caps.getUint32(4,true)>>>16,version:caps.getUint32(8,true)};
 }
 async function start(){
  controls();
  if(busy||!images)return;
  if(window.VNDataBusy?.()||window.EpdAutoUpdate?.busy()||window.countdownOperationBusy||(typeof clockImageUploadBusy!=='undefined'&&clockImageUploadBusy)){status('Chờ thao tác hiện tại hoàn tất rồi cập nhật.');return;}
  if(!navigator.bluetooth?.requestDevice){status('Để cập nhật, dùng Chrome hoặc Edge trên máy tính có Bluetooth, hoặc Chrome trên Android. Bluefy trên iPhone chỉ dùng để kết nối và điều khiển đồng hồ.');return;}
  busy=true;controls();let mark=null,choosing=false;
  try{
   let dfu=createDfu();
   if(!waiting&&typeof bleDevice!=='undefined'&&bleDevice?.gatt?.connected){
    if(typeof deviceProtocol!=='undefined'&&deviceProtocol!==PROTOCOL_NRF52)throw Error('Thiết bị không hỗ trợ mục cập nhật này.');
    original=bleDevice;
    log('Bắt đầu chuyển '+original.name+' sang chế độ cập nhật.');
    device=await timeout(dfu.setDfuMode(bleDevice));
   }else {choosing=true;device=await dfu.requestDevice(!waiting,waiting?[{services:[service]}]:[{namePrefix:'NRF_EPD'},{services:[service]}]);choosing=false;}
   if(!device){waiting=true;status('Đang chờ đồng hồ sẵn sàng. Giữ nguyên pin.');await dfu.delayPromise(4200);ui['start-button'].textContent='Tiếp tục và chọn DfuTarg';status('Đồng hồ đã chuyển sang DFU. Bấm nút lần nữa và chọn DfuTarg để nạp.');return;}
   if(dfuId&&device.id!==dfuId){device=null;throw Error('Đã chọn sang đồng hồ khác. Hãy chọn đúng máy ban đầu.');}
   dfuId=device.id;waiting=true;
   await dfu.delayPromise(700);
   ui.progress.value=0;
   let checkFinal=false;
   for(let round=0;;round++){
   let caps;
   for(let attempt=1;attempt<=5;attempt++){
    try {
     log('Kết nối chế độ cập nhật · lần '+attempt+'/5');
     status('Đang kết nối '+(device.name||'DfuTarg')+'…');
     await timeout(dfu.connect(device));
     caps=await probe(dfu);if(caps?.model===0x0752)await diagnostics(dfu,caps);
     break;
    }catch(e){
     log(message(e));
     if(attempt>=5 || !retryLink(e))throw checkFinal?Error(uncertain):e;
     if(device.gatt.connected)device.gatt.disconnect();
     const pause=[0,3500,7000,10000,12000][attempt];
     const note='Đợi '+pause/1000+' giây để đồng hồ sẵn sàng, rồi thử lại trên cùng thiết bị.';
     log(note);status(note);
     await dfu.delayPromise(pause);
     dfu=createDfu();
    }
   }
   if(meta){
    if(!caps)throw Error('Thiết bị chưa hỗ trợ OTA mã hóa. Dùng file OTA riêng cho thiết bị đời cũ.');
    if(caps.model!==info.model||caps.keyId!==info.keyId)throw Error('Gói dành cho loại đồng hồ khác. Đã dừng trước khi gửi.');
    if(priorVersion!==null&&priorVersion!==caps.version&&caps.version!==info.version)throw Error('Phiên bản thay đổi giữa hai lượt, đã dừng.');
    priorVersion=caps.version;
    if(checkFinal&&caps.version===info.version){
     log('Bộ nạp đã ghi nhận phiên bản mới. Không gửi lại dữ liệu.');
     const sent=info;clearSelection();awaitApp(sent);return;
    }
    if(info.version<=caps.version)throw Error('Cần gói mới hơn bản đang dùng.');
   }else if(caps)throw Error('Thiết bị này cần file cập nhật mã hóa; không nhận OTA cũ.');
   const image=images[phase];
   if(checkFinal){
    // Read only until both the device and the cached package have been identified.
    const init=await dfu.sendControl([6,1]);
    const empty=caps?.r2&&init.byteLength===12&&init.getUint32(4,true)===0&&init.getUint32(8,true)===0;
    if(!empty&&(init.byteLength!==12||init.getUint32(4,true)!==image.initData.byteLength||
       !dfu.checkCrc(image.initData,init.getInt32(8,true))))throw Error('Thông tin gói trên đồng hồ đã thay đổi. Dừng khôi phục tự động.');
    const ack=await dfu.sendControl([6,2]);
    if(ack.byteLength!==12||!ack.getUint32(0,true))throw Error(uncertain);
    const n=ack.getUint32(4,true);
    if(empty&&(n||ack.getUint32(8,true)))throw Error(uncertain);
    if(n>image.imageData.byteLength||!dfu.checkCrc(image.imageData.slice(0,n),ack.getInt32(8,true)))throw Error('Dữ liệu không khớp. Đã dừng trước khi ghi lại.');
    log('Kiểm tra sau gián đoạn cuối · '+n+'/'+image.imageData.byteLength+' byte.');
    if(n===image.imageData.byteLength)throw Error(uncertain);
    log(n?'Đã kiểm tra phần còn lưu. Tiếp tục nạp.':'Đồng hồ báo 0 byte và còn ở bản cũ. Gửi lại từ đầu.');
    checkFinal=false;
   }
   let disconnected=false;
   const linkLost=new Promise((_,reject)=>{
    mark=()=>{disconnected=true;reject(new DOMException('Đồng hồ đã ngắt Bluetooth.','NetworkError'));};
    device.addEventListener('gattserverdisconnected',mark);
   });
   const session=dfu;
   if(round)session.delay=18;
   // Stop outstanding data loops when abandoning this GATT session.
   const send=session.transferData.bind(session);
   session.transferData=(...args)=>session.stopped?Promise.reject(new DOMException('Đã ngắt','NetworkError')):send(...args);
   try{
    log('Đã kiểm tra thiết bị. Gửi thông tin cập nhật.');
    await Promise.race([session.transferInit(image.initData),linkLost]);
    log('Gửi phần mềm và kiểm tra từng khối.');
    await Promise.race([session.transferFirmware(image.imageData),linkLost]);
   }catch(error){
    session.stopped=true;
    device.removeEventListener('gattserverdisconnected',mark);mark=null;
    log('Dừng khi '+(session.step||'kiểm tra')+' · đã xác nhận '+(session.confirmed||0)+' byte · '+message(error));
    if(!retryLink(error))throw error;
    if(round>=2||info?.model!==0x0752)throw session.finalizing?Error(uncertain):error;
    checkFinal=!!session.finalizing;
    if(checkFinal)log('Mất phản hồi khi ghi khối cuối. Sẽ đọc lại phiên bản và dữ liệu trước khi quyết định gửi tiếp.');
    if(device.gatt.connected)device.gatt.disconnect();
    log('Tự kết nối lại đúng thiết bị · '+(round+1)+'/2. Sẽ kiểm tra lại dữ liệu trên đồng hồ.');
    status('Tạm ngắt. Đang kết nối lại, giữ nguyên pin và trang web.');
    await session.delayPromise(checkFinal?12000:8000);
    dfu=createDfu();dfu.delay=18;
    continue;
   }
   log('Đã nhận xác nhận cuối. Đang chờ đồng hồ ngắt kết nối.');
   // A reset after the last successfully acknowledged EXECUTE is expected.
   // Earlier disconnects reject control/write promises, never count as success.
   if(!disconnected&&device.gatt.connected)await new Promise(resolve=>{let timer;const done=()=>{clearTimeout(timer);device.removeEventListener('gattserverdisconnected',done);resolve();};device.addEventListener('gattserverdisconnected',done);timer=setTimeout(done,8000);});
   if(device.gatt.connected)throw Error('Đã gửi dữ liệu nhưng chưa xác nhận được đồng hồ khởi động lại. Kết nối lại để kiểm tra.');
   device.removeEventListener('gattserverdisconnected',mark);mark=null;break;
   }
   phase++;ui.progress.value=99;
   if(phase<images.length){waiting=true;ui['start-button'].textContent='Chọn DfuTarg và tiếp tục';status('Đã gửi thành phần hệ thống. Bấm nút và chọn DfuTarg để gửi phần mềm đồng hồ.');}
   else{
    log('Đã gửi xong. Kết nối lại để kiểm tra phiên bản. Giữ nguyên pin trong khi đồng hồ khởi động.');
    const sent=info;
    if(appOwner||sent?.model===0x0752){clearSelection();ui.progress.value=99;}
    else{waiting=false;phase=0;ui['start-button'].textContent='Cập nhật đồng hồ khác';}
    awaitApp(sent);
    window.dispatchEvent?.(new CustomEvent('dh-ota-sent',{detail:sent}));
   }
  }catch(e){
   if(choosing&&e.name==='NotFoundError'){log('Đã đóng cửa sổ chọn Bluetooth. Chưa gửi dữ liệu trong lần chọn này.');status('Chưa chọn thiết bị.');return;}
   log('Bước '+(waiting?'nạp':'chuyển chế độ')+' · '+Math.floor(ui.progress.value)+'% · '+e.name);const hint=/GATT Error Unknown|Connection attempt failed|GATT Server is disconnected|NetworkError/i.test(message(e))?'Kết nối Bluetooth bị gián đoạn. Đặt đồng hồ gần máy và thử lại với đúng tệp.':message(e);status('Cập nhật chưa hoàn tất. '+hint);log(message(e));ui['start-button'].textContent=waiting?'Chọn DfuTarg và thử lại':'Thử lại';}
  finally{if(mark&&device)device.removeEventListener('gattserverdisconnected',mark);release();busy=false;controls();}
 }
 if(recovery)recovery.onclick=()=>{
  if(busy||!images||info?.model!==0x0752)return;
  if(typeof bleDevice!=='undefined'&&bleDevice?.gatt?.connected){status('Đồng hồ đang kết nối bình thường. Dùng Bắt đầu cập nhật.');return;}
  if(!confirm('Chỉ tiếp tục với đúng đồng hồ và tệp đã bị ngắt. Đặt riêng thiết bị này và chọn DfuTarg. Tiếp tục?'))return;
  waiting=true;start();
 };
 ui.file.addEventListener('change',async e=>{const f=e.target.files[0];if(f&&!busy&&!window.EpdAutoUpdate?.busy()){window.dispatchEvent?.(new CustomEvent('dh-ota-reset'));await load(f,f.name);}});
 ui['start-button'].addEventListener('click',start);ui['new-device-button'].addEventListener('click',()=>reset(true));
 ui['clear-log-button'].addEventListener('click',()=>{if(!busy){ui.log.value='';details.length=0;}});
 window.EpdDfuBusy=()=>busy;window.EpdDfu={load,start,reset,refresh:controls,unload(){if(busy)return;forget();clearSelection();status('Hãy kiểm tra bản cập nhật hoặc chọn file .zip.');controls();},busy:()=>busy,info:()=>info};controls();
})();

