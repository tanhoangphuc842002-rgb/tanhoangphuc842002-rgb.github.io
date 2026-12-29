(function(root){
 'use strict';
 const $=id=>document.getElementById(id);let busy=false;
 function supported(digital=false){return typeof appVersion!=='undefined'&&[0x57,0x58,0x59,0x5A,0x5B,0x5C,0x5D,0x5E,0x5F,0x60,0x61,0x62,0x63,0x64,0x65,0x66,0x67,0x68,0x69,0x6A,0x6B,0x6C,0x6D,0x6E,0x6F,0x70,0x71,0x72,0x73,0x74,0x75,0x76,0x77,0x78,0x79,0x7a,0x7b,0x7c,0x7d,0x7e].includes(appVersion)&&(!digital||[0x5E,0x5F,0x60,0x61,0x62,0x63,0x64,0x65,0x66,0x67,0x68,0x69,0x6A,0x6B,0x6C,0x6D,0x6E,0x6F,0x70,0x71,0x72,0x73,0x74,0x75,0x76,0x77,0x78,0x79,0x7a,0x7b,0x7c,0x7d,0x7e].includes(appVersion))&&typeof gattServer!=='undefined'&&!!gattServer?.connected;}
 function controls(force=false){
  const month=$('rounded75Mode');
  if(month) month.textContent=typeof appVersion!=='undefined' && [0x70,0x71,0x72,0x73,0x74,0x75,0x76,0x77,0x78,0x79,0x7a,0x7b,0x7c,0x7d,0x7e].includes(appVersion) && supported() ? 'Đồng hồ kim lịch tháng' : 'Đồng hồ lịch 2';
  root.DashboardPhoto75?.controls(force||busy);for(const e of document.querySelectorAll('[data-dashboard75]'))e.disabled=force||busy||!!root.DeviceOperations?.current||!dashboard()||!supported();const b=$('digital75Mode');if(b)b.textContent=typeof appVersion!=='undefined'&&appVersion===0x5E?'Đồng hồ lịch 3':'Đồng hồ chung';for(const [id,digital] of [['rounded75Mode',false],['digital75Mode',true]]){const b=$(id);if(b)b.disabled=force||busy||!!root.DeviceOperations?.current||!supported(digital);}}
 const dashboard=()=>typeof appVersion!=='undefined'&&appVersion>=0x5F;
 let digital=false;function say(text){const el=$(digital?'digital75Status':'rounded75Status');if(el)el.textContent=text;root.addLog?.((digital?(dashboard()?'Đồng hồ chung: ':'Đồng hồ lịch 3: '):'Đồng hồ lịch 2: ')+text);}
 async function show(wantDigital=false){
  if(busy||root.DeviceOperations?.current)return;
  digital=wantDigital;
  if(!supported(digital)){say('Kết nối đồng hồ và cập nhật phần mềm để dùng mẫu này.');return;}
  if(!digital && [0x70,0x71,0x72,0x73,0x74,0x75,0x76,0x77,0x78,0x79,0x7a,0x7b,0x7c,0x7d,0x7e].includes(appVersion)) return root.sendTimeCommand(13,'Đồng hồ kim lịch tháng');
  busy=true;controls();
  try{
   say('Đang kiểm tra dữ liệu…');
   await root.ExternalResourceInstaller.countdownOperation(async(client,check)=>{
    // Read-only capability check. Showing a clock never repartitions personal data.
    const parts=await client.partitions();check();
    const part=parts.find(p=>p.id===7),info=await client.inspect(7);check();
    const update='Vào mục Cài đặt đồng hồ rồi bấm Cài đặt đồng hồ để bổ sung mẫu này.';
    if(!part||info.code||info.length<160||info.length>part.size-32)throw Error(update);
    let end=info.length,tail=await client.readRange(part.offset+32+end-12,12);check();
    let v=new DataView(tail.buffer,tail.byteOffset,tail.byteLength);
    // AN14 follows the existing RND1/DGT1 banks; it does not replace them.
    if(v.getUint32(0,true)===0x34314e41){
     const start=v.getUint32(4,true),total=v.getUint32(8,true),calendar=parts.find(p=>p.id===5);
     if(start<104||start+1024+12!==end||total<=1024||total>8192||!calendar)throw Error(update);
     const first=await client.readRange(calendar.offset+32+24,4);check();
     if(new DataView(first.buffer,first.byteOffset,first.byteLength).getUint32(0,true)!==272+total-1024)throw Error(update);
     end=start;tail=await client.readRange(part.offset+32+end-12,12);check();v=new DataView(tail.buffer,tail.byteOffset,tail.byteLength);
    }
    const at=v.getUint32(4,true),n=v.getUint32(8,true);
    if(v.getUint32(0,true)!==0x31444e52||at>=end-12||n!==end-12-at)throw Error(update);
    const head=await client.readRange(part.offset+32+at,16);check();
    if(![84,70,71,49,1,11,48,0].every((x,i)=>head[i]===x)||n!==148+new DataView(head.buffer,head.byteOffset).getUint32(8,true))throw Error(update);
    if(digital){
     if(at<12)throw Error(update);
     const tail2=await client.readRange(part.offset+32+at-12,12);check();
     const d=new DataView(tail2.buffer,tail2.byteOffset,tail2.byteLength),start=d.getUint32(4,true),size=d.getUint32(8,true);
     if(d.getUint32(0,true)!==0x31544744||start>=at-12||size!==at-12-start||size<148)throw Error(update);
     const h=await client.readRange(part.offset+32+start,16);check();
     if(![84,70,71,49,1,11,48,0].every((x,i)=>h[i]===x))throw Error(update);
     const first=148+new DataView(h.buffer,h.byteOffset).getUint32(8,true);
     if(dashboard()){
      if(size<first+3868)throw Error(update);
      const bg=await client.readRange(part.offset+32+start+first,8);check();
      if(![68,66,80,49].every((x,i)=>bg[i]===x)||new DataView(bg.buffer,bg.byteOffset).getUint32(4,true)!==size-first-8)throw Error(update);
     }else if(size!==first)throw Error(update);
    }

   });
   if(!await root.sendTimeCommand(digital?14:13,digital?(dashboard()?'Đồng hồ chung':'Đồng hồ lịch 3'):'Đồng hồ lịch 2'))throw Error('Chưa mở được mặt đồng hồ. Hãy kết nối lại rồi thử tiếp.');
   say('Đã mở '+(digital?(dashboard()?'đồng hồ chung':'đồng hồ lịch 3'):'đồng hồ lịch 2')+'. Ngày hiện tại được đánh dấu đỏ.');
  }catch(e){say('Chưa hoàn tất: '+e.message);root.ConsoleUI?.openLog();}
  finally{busy=false;controls();}
 }
 async function locationAction(save){
  if(busy||root.DeviceOperations?.current||!dashboard()||!supported())return;
  busy=true;digital=true;controls();let saved=false;
  try{
   if(save){const value=root.Quote75.placeText($('dashboard75Place').value);say('Đang lưu địa điểm…');await root.ExternalResourceInstaller.countdownOperation((c,check,write)=>root.Quote75.savePlace(c,value,check,write));for(const id of ['dashboard75Place','quote75Place','art75Place'])if($(id))$(id).value=value;saved=true;}
   else{$('dashboard75Place').value=await root.ExternalResourceInstaller.countdownOperation((c,check)=>root.Quote75.readPlace(c,check));say('Đã đọc địa điểm đang lưu.');}
  }catch(e){say('Chưa hoàn tất: '+e.message);root.ConsoleUI?.openLog();}
  finally{busy=false;controls();}
  if(saved)await show(true);
 }
 root.RoundedClock75={controls,show:()=>show(false)};root.DigitalCalendar75={controls,show:()=>show(true),loadLocation:()=>locationAction(false),saveLocation:()=>locationAction(true)};controls();
})(globalThis);
