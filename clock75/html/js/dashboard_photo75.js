(function(root) {
 'use strict';

 const node = typeof module !== 'undefined' && module.exports;
 const store = node ? require('./resource_store') : root.EPDResourceStore;
 const builder = node ? require('./resource_builder') : root.EPDResourceBuilder;
 const codec = node ? require('./photo_codec75') : root.PhotoCodec75;
 const editor = node ? require('./photo_editor') : root.PhotoClockEditor;
 const WIDTH = 264, HEIGHT = 138, X = 9, Y = 9, FONT_ID = 7;

 const view = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
 function pictureAt(digital) {
  if (!digital || digital.length < 148) return -1;
  const at = 148 + view(digital).getUint32(8, true);
  const header = digital.subarray(at, at + 8);
  if (header.length !== 8 || !codec.tag(digital.subarray(at), 'DBP1') ||
      view(header).getUint32(4, true) !== digital.length - at - 8) return -1;
  return at + 8;
 }

 function defaultDigital(digital) {
  const at = pictureAt(digital);
  if (at < 0) throw Error('Hãy cài tài nguyên Đồng hồ chung trước.');
  return at;
 }

 function hasCustom(digital) {
  const at = pictureAt(digital);
  return at >= 0 && digital[at + 5] === 1;
 }

 function background(digital, at) {
  const encoded = digital.slice(at);
  encoded[5] = 0;
  return codec.decode(encoded, 800);
 }

 function readCrop(digital) {
  const raw = background(digital, defaultDigital(digital));
  const crop = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  for (let row = 0; row < HEIGHT; row++) {
   for (let col = 0; col < WIDTH; col++) {
    const x = X + col, offset = 16 + (Y + row)*100 + (x >> 3), bit = 0x80 >> (x & 7);
    const red = !(raw[offset+48000] & bit), black = !(raw[offset] & bit);
    const light = black || red ? 0 : 255;
    crop.set([red ? 255 : light, light, light, 255], (row * WIDTH + col) * 4);
   }
  }
  return crop;
 }

 function replaceCrop(digital, crop, custom) {
  if (!(crop instanceof Uint8ClampedArray) || crop.length !== WIDTH * HEIGHT * 4)
   throw Error('Ảnh phải đúng khung 264 × 138.');
  const at = defaultDigital(digital), raw = background(digital, at);
  for (let row = 0; row < HEIGHT; row++) {
   for (let col = 0; col < WIDTH; col++) {
    const x = X + col, offset = 16 + (Y + row)*100 + (x >> 3), bit = 0x80 >> (x & 7);
    const pos = (row * WIDTH + col) * 4;
    const r = crop[pos], g = crop[pos+1], b = crop[pos+2];
    if (crop[pos+3] !== 255 || ![0,255].includes(r) || ![0,255].includes(g) || b !== g || g > r)
     throw Error('Ảnh phải được chuyển sang đen, trắng và đỏ.');
    raw[offset] |= bit;
    raw[offset+48000] |= bit;
    if (r === 0) raw[offset] &= ~bit;
    else if (g === 0) raw[offset+48000] &= ~bit;
   }
  }
  const encoded = codec.encode(raw, 800);
  if (encoded[3] !== 50) throw Error('Ảnh vượt dung lượng nén của Đồng hồ chung.');
  encoded[5] = custom ? 1 : 0;
  const next = new Uint8Array(at + encoded.length);
  next.set(digital.subarray(0, at));
  view(next).setUint32(at - 4, encoded.length, true);
  next.set(encoded, at);
  return next;
 }

 function fitPackage(bytes, requested, custom, partitions) {
  const current = store.parsePackage(bytes);
  if (current.id !== FONT_ID || current.revision === 0xffffffff)
   throw Error('Bộ font hiện tại không hợp lệ.');
  const partition = partitions.find(part => part.id === FONT_ID);
  if (!partition) throw Error('Đồng hồ chưa cài vùng font.');
  const maxBytes = Math.min(partition.size, 65536);
  const fonts = builder.decodeFonts(current.payload);
  const digital = fonts.digital;
  let crop = requested;
  for (const blockSize of custom ? [1,2,3,4,6,8,12,16,24,32] : [1]) {
   if (blockSize > 1) {
    crop = new Uint8ClampedArray(requested.length);
    for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
     const sy = Math.min(HEIGHT-1, y-y%blockSize + (blockSize>>1));
     const sx = Math.min(WIDTH-1, x-x%blockSize + (blockSize>>1));
     const pixel = (sy*WIDTH+sx)*4;
     crop.set(requested.subarray(pixel,pixel+4), (y*WIDTH+x)*4);
    }
   }
   fonts.digital = replaceCrop(digital, crop, custom);
   const payload = builder.encodeFonts(fonts);
   if (payload.length + 32 > maxBytes) continue;
   const next = builder.wrap(FONT_ID, payload, current.revision + 1);
   store.validateTarget(store.parsePackage(next), partitions);
   return {bytes:next,crop,simplified:blockSize>1};
  }
  throw Error('Ảnh và bộ font vượt dung lượng. Hãy chọn ảnh có ít chi tiết hơn.');
 }

 async function writePicture(client, crop, custom, options) {
  const {check,write,snapshot,progress,recovery}=options;
  const status=store.parseStatus(await client.status());check();
  if (status.active) {
   if (!recovery || status.active !== FONT_ID)
    throw Error('Đồng hồ đang cập nhật dữ liệu khác. Hãy thử lại sau.');
   await client.request(5);check();
  }
  const parts=await client.partitions();check();
  const partition=parts.find(part=>part.id===FONT_ID);
  if (!partition) throw Error('Hãy cài tài nguyên Đồng hồ chung trước.');
  const info=await client.inspect(FONT_ID);check();
  const before=info?.code===0?await client.readPackage(partition):recovery;
  check();
  if (!before) throw Error('Chưa đọc được bộ font. Hãy kết nối lại hoặc cài tài nguyên Đồng hồ chung.');
  const next=fitPackage(before,crop,custom,parts);
  const verify=async bytes=>{
   const wanted=store.parsePackage(bytes),got=await client.inspect(FONT_ID);check();
   if (!got || got.code || got.length!==wanted.payload.length || got.crc!==wanted.crc || got.revision!==wanted.revision)
    throw Error('Đồng hồ chưa xác nhận ảnh đã lưu.');
  };
  if (info?.code===0) {
   await verify(before);
   const packed=store.parsePackage(next.bytes);
   if (packed.crc===info.crc && packed.payload.length===info.length) return next;
  }
  snapshot(before);check();
  let started=false;
  try {
   for(let attempt=0;;attempt++){
    check();
    try{await client.request(6,Uint8Array.of(77,73,71,49));started=true;break;}
    catch(error){if(error.code!==2||attempt>=59)throw error;await new Promise(resolve=>setTimeout(resolve,1000));}
   }
   check();write();
   await client.upload(next.bytes,(n,total,durable)=>{check();progress(durable??n,total);},parts);
   check();await verify(next.bytes);
   await client.leave();check();started=false;
   return next;
  } catch (error) {
   if (started && !client.closed) {
    try {
     check();await client.request(5);check();
     await client.upload(before,()=>check(),parts);await verify(before);
     await client.leave();started=false;
    } catch (_) {
     error.message += ' Kết nối lại rồi thử lưu để dùng bản phục hồi.';
    }
   }
   throw error;
  } finally {
   if (started && !client.closed) {
    try {check();await client.request(5);await client.leave();}catch(_){}
   }
  }
 }

 const api={hasCustom,readCrop,replaceCrop,fitPackage,writePicture};
 if (node) {module.exports=api;return;}

 const $=id=>document.getElementById(id);
 const canvas=$('dashboardPhotoPreview');
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 const adjustments={
  brightness:$('dashboardPhotoBrightness'),
  contrast:$('dashboardPhotoContrast')
 };
 const supported=()=>typeof appVersion!=='undefined'&&[0x6f,0x70,0x71,0x72,0x73,0x74,0x75,0x76,0x77,0x78,0x79,0x7a,0x7b,0x7c,0x7d,0x7e].includes(appVersion)&&
                     typeof gattServer!=='undefined'&&!!gattServer?.connected;
 let image=null, state=editor.defaults(), pixels=null, busy=false, preparing=false, forced=false, generation=0;
 const message=s=>{$('dashboardPhotoStatus').textContent=s;};
 function controls(force=forced) {
  forced=force;
  const disabled=forced||busy||preparing||!!root.DeviceOperations?.current||!supported();
  for (const button of document.querySelectorAll('[data-dashboard-photo]')) button.disabled=disabled;
  for (const control of document.querySelectorAll('[data-dashboard-photo-edit]')) control.disabled=disabled||!image;
  $('dashboardPhotoSave').disabled=disabled||!pixels;
 }
 function paint() {
  ctx.fillStyle='#fff';ctx.fillRect(0,0,WIDTH,HEIGHT);
  pixels=null;
  if (image) {
   const p=editor.placement(image.naturalWidth,image.naturalHeight,state,WIDTH,HEIGHT);
   ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.drawImage(image,-p.width/2,-p.height/2,p.width,p.height);ctx.restore();
   const raw=ctx.getImageData(0,0,WIDTH,HEIGHT);
   pixels=root.EpdClockImageProcessing.process(raw.data,WIDTH,HEIGHT,state,false);
   raw.data.set(pixels);ctx.putImageData(raw,0,0);
  }
  controls();
 }
 async function choose() {
  const token=++generation,file=$('dashboardPhotoFile').files?.[0];
  image=null;pixels=null;preparing=true;controls();
  try {
   if (!file) return;
   if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>10485760)
    throw Error('Chọn ảnh JPG, PNG hoặc WebP, tối đa 10 MB.');
   const url=URL.createObjectURL(file);
   try {
    const next=new Image();
    await new Promise((resolve,reject)=>{next.onload=resolve;next.onerror=()=>reject(Error('Không đọc được ảnh.'));next.src=url;});
    if (token!==generation) return;
    if (!next.naturalWidth || next.naturalWidth*next.naturalHeight>32000000)
     throw Error('Chọn ảnh có kích thước dưới 32 triệu điểm ảnh.');
    image=next;resetEditor();message('Căn ảnh rồi bấm Lưu ảnh vào đồng hồ.');
   } finally {URL.revokeObjectURL(url);}
  } catch (error) {if (token===generation) message(error.message);}
  finally {if (token===generation) {preparing=false;paint();}}
 }
 function resetEditor() {
  state=editor.defaults();
  for (const [key,input] of Object.entries(adjustments)) {
   input.value=String(state[key]);
   $(input.id+'Value').value=input.value;
  }
 }
 function edit(action) {
  if (!image || busy) return;
  if (action==='reset') resetEditor();
  else if (action==='rotate') state.rotation=(state.rotation+90)%360;
  else if (action==='cover'||action==='contain') {state.fit=action;state.zoom=1;state.x=state.y=0;}
  else if (action==='in'||action==='out') state.zoom=editor.clamp(state.zoom*(action==='in'?1.12:1/1.12),.2,8);
  paint();
 }
 function portable(bytes) {
  let text='';for (const byte of bytes) text+=String.fromCharCode(byte);
  return btoa(text);
 }
 const unportable=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0));
 function factoryCrop() {
  const entry=root.EPDDashboardProjects?.times?.files?.find(item=>item.name==='fonts.ers');
  if (!entry) throw Error('Chưa tìm thấy ảnh mặc định.');
  return readCrop(builder.decodeFonts(store.parsePackage(unportable(entry.base64)).payload).digital);
 }
 async function save(restore=false) {
  if (!supported() || busy || preparing || root.DeviceOperations?.current) return;
  if (!restore && !pixels) return;
  busy=true;controls();
  const bar=$('dashboardPhotoProgress');bar.value=0;
  try {
   const key='epd75_dashboard_photo_backup_'+bleDevice.id;
   const saved=localStorage.getItem(key), recovery=saved?unportable(saved):null;
   const crop=restore?factoryCrop():pixels;
   message('Đang đọc tài nguyên ảnh trên đồng hồ…');
   const result=await root.ExternalResourceInstaller.countdownOperation((client,check,write)=>writePicture(client,crop,!restore,{
    check,write,recovery,
    snapshot:bytes=>{
     try {localStorage.setItem(key,portable(bytes));}
     catch (_) {throw Error('Trình duyệt chưa lưu được bản phục hồi. Chưa ghi ảnh.');}
     message('Đang chép ảnh lên đồng hồ…');
    },
    progress:(n,total)=>{bar.value=n/total;}
   }));
   localStorage.removeItem(key);bar.value=1;
   const preview=ctx.createImageData(WIDTH,HEIGHT);
   preview.data.set(result.crop);ctx.putImageData(preview,0,0);
   if (!await root.sendTimeCommand(14,'Đồng hồ chung'))
    throw Error('Ảnh đã lưu. Hãy kết nối lại rồi mở Đồng hồ chung.');
   message(restore?'Đã khôi phục ảnh mặc định.':result.simplified?
    'Đã lưu ảnh. Ảnh đã được giảm chi tiết để vừa bộ nhớ.':'Đã lưu ảnh cho Đồng hồ chung.');
  } catch (error) {message(error.message);root.ConsoleUI?.openLog();}
  finally {busy=false;controls();}
 }
 let drag=null;
 canvas.style.touchAction='none';
 canvas.addEventListener('pointerdown',e=>{
  if (!image||busy) return;
  drag={x:e.clientX,y:e.clientY,px:state.x,py:state.y};
  canvas.setPointerCapture(e.pointerId);
 });
 canvas.addEventListener('pointermove',e=>{
  if (!drag||busy) return;
  const bounds=canvas.getBoundingClientRect();
  state.x=editor.clamp(drag.px+(e.clientX-drag.x)*WIDTH/bounds.width,-WIDTH,WIDTH);
  state.y=editor.clamp(drag.py+(e.clientY-drag.y)*HEIGHT/bounds.height,-HEIGHT,HEIGHT);
  paint();
 });
 for (const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,()=>{drag=null;});
 $('dashboardPhotoFile').addEventListener('change',choose);
 for (const button of document.querySelectorAll('button[data-dashboard-photo-edit]'))
  button.addEventListener('click',()=>edit(button.dataset.dashboardPhotoEdit));
 for (const [key,input] of Object.entries(adjustments)) {
  input.addEventListener('input',()=>{
   if (input.disabled || !image) return;
   state[key]=Number(input.value);
   $(input.id+'Value').value=input.value;
   paint();
  });
 }
 $('dashboardPhotoSave').addEventListener('click',()=>save());
 $('dashboardPhotoRestore').addEventListener('click',()=>save(true));
 root.DashboardPhoto75={...api,controls};
 paint();
})(globalThis);
