/* Explicit one-packet clock selection, enabled only for inspected releases. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),T=window.VNTransport;
const previewBase=new URL('face-previews/',document.currentScript?.src||location.href);
const rows=[
 {name:'Đồng hồ số',description:'Đồng hồ số lớn.',modes:[2,2]},
 {name:'Đồng hồ và lịch tháng',description:'Giờ ở bên phải, lịch tháng ở bên trái. Nếu bạn đang bật Việc cần làm, phần lịch sẽ hiện danh sách đó; có thể tắt trong mục Việc cần làm.',modes:[3,3]},
 {name:'Đồng hồ, thứ và ngày',description:'Lịch tháng bên trái; thứ, ngày và giờ bên phải.',modes:[4,4]},
 {name:'Đồng hồ nhắc ngày lễ',description:'Giờ lớn và số ngày tới ngày lễ gần nhất.',modes:[5,10]},
 {name:'Đồng hồ và ngày lớn',description:'Giờ bên trái; ngày, tháng và âm lịch bên phải.',modes:[10,11]},
 {name:'Đồng hồ lật',description:'Các ô số nền trắng với khe lật, dấu hai chấm đỏ và lịch tháng bên phải. Dùng được cả khi không có ngày đánh dấu.',modes:[11,12]},
 {name:'Đồng hồ',description:'Giờ lớn, dễ xem.',modes:[12,13]}
];
function portrait(){return device()?.portrait===true;}
function personal(){return device()?.personal===true;}
const artRow={name:"Đồng hồ tranh dọc",description:"Giờ và phút xếp dọc, hình mèo bên dưới.",modes:[12,13]};
const calendarPortraitRow={name:"Đồng hồ lịch dọc",description:"Lịch xé với ngày lớn phía trên và giờ nằm ngang phía dưới.",modes:[12,13]};
const calendar3Row={
 name:"Đồng hồ lịch 3",
 description:"Lịch tháng bên trái. Giờ, âm lịch, nhiệt độ và pin bên phải. Sự kiện sắp tới ở trên.",
 modes:[17,17]
};
function calendar3Supported(){
 return [293,294,297,298,318,319,332,333,336,337,354,355,358,359,362,363,370,371].includes(nrf52FirmwareVersion)&&nrf52PanelProfile===0x21||
        [295,296,299,300,320,321,334,335,338,339,356,357,360,361,364,365,372,373].includes(nrf52FirmwareVersion)&&nrf52PanelProfile===0x29;
}
const bigRow={name:"Đồng hồ",description:"Giờ lớn nằm ngang và ngày tháng bên dưới.",modes:[13,7]};
const segmentRow = {
 name: 'Đồng hồ digital',
 description: 'Hai số giờ màu đỏ, phút màu đen. Bốn ký tự cuối của tên thiết bị nằm cạnh mức pin.',
 modes: [19, 19]
};
function analogStyle() {
 const build = typeof nrf52ReportedFirmwareVersion === 'undefined' ? 0 : nrf52ReportedFirmwareVersion;
 const styles = nrf52PanelProfile === 0x21
   ? {462:1,463:1,466:2,467:2,470:3,471:3,474:4,475:4,480:5,481:5,484:5,485:5,488:5,489:5,492:5,493:5,496:5,497:5,500:5,501:5,504:5,505:5,508:5,509:5,512:5,513:5,516:5,517:5,520:5,521:5,524:5,525:5,528:6,529:6,532:6,533:6,540:6,541:6,545:6,549:6,553:6,556:6,560:6,561:6,564:6,565:6,568:6,569:6,570:6,571:6,574:6,575:6,596:6}
   : nrf52PanelProfile === 0x29 ? {464:1,465:1,468:2,469:2,472:3,473:3,476:4,477:4,482:5,483:5,486:5,487:5,490:5,491:5,494:5,495:5,498:5,499:5,502:5,503:5,506:5,507:5,510:5,511:5,514:5,515:5,518:5,519:5,522:5,523:5,526:5,527:5,530:6,531:6,534:6,535:6,539:6,542:6,543:6,547:6,551:6,555:6,558:6,562:6,563:6,566:6,567:6,572:6,573:6,576:6,577:6,597:6} : {};
 return styles[build] || 0;
}
function segmentSupported() {
 if (analogStyle()) return true;
 const build = typeof nrf52ReportedFirmwareVersion === 'undefined' ? 0 : nrf52ReportedFirmwareVersion;
 return nrf52PanelProfile === 0x21 && [448, 449, 452, 453, 454, 456, 458].includes(build) ||
        nrf52PanelProfile === 0x29 && [450, 451, 455, 457, 459, 460, 461].includes(build);
}
function availableRows() {
 const faces = standardRows().slice();
 if(device()&&window.ZSmall?.active()){
 const i=faces.indexOf(rows[2]);if(i>=0)faces.splice(i,1,{name:'Đồng hồ kim 12 con giáp',z:4,modes:[4,4]});
 faces.push({name:'Đồng hồ số 12 con giáp',z:15,modes:[15,15]});
 }
 return device() && segmentSupported() ? [...faces, segmentRow] : faces;
}
function standardRows(){if(personal())return [...rows.slice(0,5),[274,276,278,279,280,281,282,283,284,285,286,287,288,289,290,291,292,293,294,295,296,297,298,299,300,318,319,320,321,332,333,334,335,336,337,338,339,354,355,356,357,358,359,360,361,362,363,364,365,370,371,372,373].includes(nrf52FirmwareVersion)?calendarPortraitRow:artRow,...([270,272,274,276,278,279,280,281,282,283,284,285,286,287,288,289,290,291,292,293,294,295,296,297,298,299,300,318,319,320,321,332,333,334,335,336,337,338,339,354,355,356,357,358,359,360,361,362,363,364,365,370,371,372,373].includes(nrf52FirmwareVersion)?[bigRow]:[]),...(calendar3Supported()?[calendar3Row]:[])];if(portrait())return rows.slice(0,6);return rows.slice(0,!device()||[205,206,207,208,209,210,211,212,213,214,215,216,217,218,219,220,221,222,223,224,225,226,227,228,229,230,231,232,233,234,235,236,237,238,239,242,243,244,241,245,246,247,248,249,250,251,252,253,254,255,256,257,258,259,260,261,262,263,264,266,268,270,272,274,276,278,279,280,281,282,283,284,285,286,287,288,289,290,291,292,293,294,295,296,297,298,299,300,318,319,320,321,332,333,334,335,336,337,338,339,354,355,356,357,358,359,360,361,362,363,364,365,370,371,372,373].includes(nrf52FirmwareVersion)?7:6);}
function kimMonth(row){return row===calendarPortraitRow && analogStyle() && nrf52ReportedFirmwareVersion>=484;}
function label(row){if(kimMonth(row))return "Đồng hồ kim lịch tháng";if(row===rows[0]&&device()&&analogStyle())return "Đồng hồ kim";if(row===rows[0]&&portrait())return "Đồng hồ dọc";return row===rows[0]&&(!device()||[193,194,195,196,197,198,199,200,203,204,205,206,207,208,209,210,211,212,213,214,215,216,217,218,219,220,221,222,223,224,225,226,227,228,229,230,231,232,233,234,235,236,237,238,239,242,243,244,241,245,246,247,248,249,250,251,252,253,254,255,256,257,258,259,260,261,262,263,264,266,268,270,272,274,276,278,279,280,281,282,283,284,285,286,287,288,289,290,291,292,293,294,295,296,297,298,299,300,318,319,320,321,332,333,334,335,336,337,338,339,354,355,356,357,358,359,360,361,362,363,364,365,370,371,372,373].includes(nrf52FirmwareVersion))?'Đồng hồ 3D':row.name;}
let busy=false,versionKey='';
function device(){
 if(typeof deviceProtocol==='undefined'||deviceProtocol!==PROTOCOL_NRF52||!gattServer?.connected||!nrf52ModelDetected||nrf52ModelId!==2||!epdCharacteristic)return null;
 const big=nrf52PanelProfile===0x29,ok=big?[191,192,195,196,207,208,211,212,215,216,221,222,225,226,230,231,234,235,238,239,244,241,245,248,249,252,253,254,255,256,257,258,259,260,261,262,263,280,281,283,284,287,288,291,292,295,296,299,300,320,321,334,335,338,339,356,357,360,361,364,365,372,373]:nrf52PanelProfile===0x21?[189,190,193,194,197,198,199,200,203,204,205,206,209,210,213,214,217,218,219,220,223,224,227,228,229,232,233,236,237,242,243,246,247,250,251,254,255,256,257,258,259,260,261,262,263,264,266,268,270,272,274,276,278,279,282,285,286,289,290,293,294,297,298,318,319,332,333,336,337,354,355,358,359,362,363,370,371]:[];
 if(!ok.includes(nrf52FirmwareVersion))return null;
 return {portrait:[279,280,281,282,283,284,285,286,287,288,289,290,291,292,293,294,295,296,297,298,299,300,318,319,320,321,332,333,334,335,336,337,338,339,354,355,356,357,358,359,360,361,362,363,364,365,370,371,372,373].includes(nrf52FirmwareVersion)||!big&&[264,266,268,270,272,274,276,278,279,280,281,282,283,284,285,286,287,288,289,290,291,292,293,294,295,296,297,298,299,300,318,319,320,321,332,333,334,335,336,337,338,339,354,355,356,357,358,359,360,361,362,363,364,365,370,371,372,373].includes(nrf52FirmwareVersion),personal:[279,280,281,282,283,284,285,286,287,288,289,290,291,292,293,294,295,296,297,298,299,300,318,319,320,321,332,333,334,335,336,337,338,339,354,355,356,357,358,359,360,361,362,363,364,365,370,371,372,373].includes(nrf52FirmwareVersion)||!big&&[266,268,270,272,274,276,278,279,280,281,282,283,284,285,286,287,288,289,290,291,292,293,294,295,296,297,298,299,300,318,319,320,321,332,333,334,335,336,337,338,339,354,355,356,357,358,359,360,361,362,363,364,365,370,371,372,373].includes(nrf52FirmwareVersion),key:[bleDevice?.id,nrf52PanelProfile,nrf52FirmwareVersion,segmentSupported(),analogStyle()].join('|'),big,id:(nrf52FirmwareVersion>=254?(big?([254,256,258,260,262,264,266,268,270,272,274,276,278,280,282,283,285,287,289,291,293,295,297,299,318,320,332,334,336,338,354,356,358,360,362,364,370,372].includes(nrf52FirmwareVersion)?'ce290-month':'noce290-month'):([254,256,258,260,262,264,266,268,270,272,274,276,278,280,282,283,285,287,289,291,293,295,297,299,318,320,332,334,336,338,354,356,358,360,362,364,370,372].includes(nrf52FirmwareVersion)?'ce213-month-up3':'noce213-month-up3')):({189:'ce213',190:'noce213',191:'ce290',192:'noce290',193:'ce213-retro',194:'noce213-retro',195:'ce290-retro',196:'noce290-retro',197:'ce213-retro-up3',198:'noce213-retro-up3',199:'ce213-quotes',200:'noce213-quotes',203:'ce213-quotes-up6',204:'noce213-quotes-up6',205:'ce213-outline',206:'noce213-outline',207:'ce290-outline',208:'noce290-outline',209:'ce213-outline',210:'noce213-outline',211:'ce290-outline',212:'noce290-outline',213:'ce213-month',214:'noce213-month',215:'ce290-month',216:'noce290-month',217:'ce213-month-up3',218:'noce213-month-up3',219:'ce213-month-up3',220:'noce213-month-up3',221:'ce290-month',222:'noce290-month',223:'ce213-month-up3',224:'noce213-month-up3',229:'noce213-month-up3',233:'noce213-month-up3',237:'noce213-month-up3',243:'noce213-month-up3',247:'noce213-month-up3',251:'noce213-month-up3',225:'ce290-month',230:'ce290-month',234:'ce290-month',238:'ce290-month',244:'ce290-month',248:'ce290-month',252:'ce290-month',226:'noce290-month',231:'noce290-month',235:'noce290-month',239:'noce290-month',241:'noce290-month',245:'noce290-month',249:'noce290-month',253:'noce290-month',227:'ce213-month-up3',228:'ce213-month-up3',232:'ce213-month-up3',236:'ce213-month-up3',242:'ce213-month-up3',246:'ce213-month-up3',250:'ce213-month-up3'})[nrf52FirmwareVersion]),ch:epdCharacteristic};
}
function unavailable(){
 return typeof gattServer==='undefined'||!gattServer?.connected?'Kết nối đồng hồ để xem những giao diện phù hợp.':'Đồng hồ này vẫn dùng nút chuyển giao diện phía trên. Các mẫu chọn trực tiếp chỉ hiện trên phiên bản có hỗ trợ.';
}
function blocked(){return !!(window.VNDataBusy?.()||window.EpdDfuBusy?.()||window.EpdAutoUpdate?.busy?.()||window.countdownOperationBusy||(typeof clockImageUploadBusy!=='undefined'&&clockImageUploadBusy));}
function preview(){const n=Number($('clock-face-select').value),row=availableRows()[n];if(!row)return;
 window.ZSmall?.show(row.z||0);if(row.z)return;
 if(kimMonth(row)){
 const image=$('clock-face-preview');
 image.style.maxWidth='100%';
 image.src=new URL((analogStyle()===6&&window.EpdWebsiteI18n?.current()==='en'?'en/':'')+(analogStyle()===6?'kim-sharp-month-':'kim-month-')+(device().big?'290':'213')+'.png',previewBase).href;
 image.alt=label(row);
 $('clock-face-preview-status').textContent='';
 $('clock-face-description').textContent='Đồng hồ kim và lịch tháng. Thứ Bảy và Chủ nhật màu đỏ.';
 return;
 }
 if (row === rows[0] && device() && analogStyle()) {
  const style=analogStyle(), size=device().big?'290':'213';
  const image=$('clock-face-preview');
  image.style.maxWidth='100%';
  image.src=new URL((style===6&&window.EpdWebsiteI18n?.current()==='en'?'en/':'')+'analog-'+style+'-'+size+'.png?v=63.13',previewBase).href;
  image.alt='Đồng hồ kim — hình minh họa';
  $('clock-face-preview-status').textContent='';
  $('clock-face-description').textContent='Đồng hồ kim, ngày lớn, âm lịch, số tuần'+(style>=3?', nhiệt độ':'')+' và điện áp pin.';
  return;
 }
 if (row === segmentRow) {
  const image = $('clock-face-preview');
  const size = device().big ? '290' : '213';
  image.style.maxWidth = '100%';
  image.src = new URL('seven-segment-' + size + '.png?v=63.08', previewBase).href;
  image.alt = label(row) + ' — hình minh họa';
  $('clock-face-preview-status').textContent = '';
  $('clock-face-description').textContent = row.description;
  return;
 }
 const redHours=row===bigRow&&[358,359,360,361,362,363,364,365,370,371,372,373].includes(nrf52FirmwareVersion);if(row===calendar3Row||redHours){
 const image=$('clock-face-preview');
 const size=nrf52PanelProfile===0x29?'290':'213';
 const language=window.EpdWebsiteI18n?.current()==='en'?'en/':'';
 image.style.maxWidth='100%';
 $('clock-face-preview-status').textContent='';
 const filename=redHours?(nrf52FirmwareVersion >= 362 ? 'landscape-big-black-colon-' : 'landscape-big-red-'):nrf52FirmwareVersion>=297?'calendar3-date-':'calendar3-';
 image.src=new URL(language+filename+size+'.png?v='+(redHours?'62.78':'62.53'),previewBase).href;
 image.alt=label(row)+' — hình minh họa';
 $('clock-face-description').textContent=redHours?'Giờ đỏ, phút đen. Âm lịch và nhiệt độ ở phía dưới.':row.description;
 return;
}const dir=window.EpdWebsiteI18n?.current()==='en'?'en/':'';const upright=portrait()&&(n===0||personal()&&n===5);const url=new URL(dir+([279,280,281,282,283,284,285,286,287,288,289,290,291,292,293,294,295,296,297,298,299,300,318,319,320,321,332,333,334,335,336,337,338,339,354,355,356,357,358,359,360,361,362,363,364,365,370,371,372,373].includes(nrf52FirmwareVersion)?(n===0?(nrf52PanelProfile===41?'portrait-290.png':'portrait-bold-v2037.png'):n===5?(nrf52PanelProfile===41?'portrait-calendar-290.png':'portrait-calendar-four.png'):n===6?'landscape-big-v2035.png':'clock-'+(n+1)+'.png'):nrf52FirmwareVersion===278?(n===0?'portrait-bold-v2037.png':n===5?'portrait-inner-border-v2038.png':n===6?'landscape-big-v2035.png':'clock-'+(n+1)+'.png'):nrf52FirmwareVersion===276?(n===0?'portrait-bold-v2037.png':n===5?'portrait-reference-v2037.png':n===6?'landscape-big-v2035.png':'clock-'+(n+1)+'.png'):nrf52FirmwareVersion===274?(n===0?'portrait-bold-v2034.png':n===5?'portrait-calendar-v2036.png':n===6?'landscape-big-v2035.png':'clock-'+(n+1)+'.png'):nrf52FirmwareVersion===272?(n===0?'portrait-bold-v2034.png':n===5?'portrait-art-v2034.png':n===6?'landscape-big-v2035.png':'clock-'+(n+1)+'.png'):nrf52FirmwareVersion===270?(n===0?'portrait-bold-v2034.png':n===5?'portrait-art-v2034.png':n===6?'landscape-big-v2034.png':'clock-'+(n+1)+'.png'):nrf52FirmwareVersion===268&&upright?(n===5?'portrait-art-v2033.png':'portrait-bold-v2033.png'):upright?(personal()?(n===5?'portrait-art.png':'portrait-bold.png'):'portrait-clock.png'):'clock-'+(n+1)+'.png'),previewBase);$('clock-face-preview').style.maxWidth=upright?'256px':'100%';url.searchParams.set('v','6209');$('clock-face-preview-status').textContent='';$('clock-face-preview').src=url.href;$('clock-face-preview').alt=label(row)+' — hình minh họa';$('clock-face-description').textContent=[276,278,279,280,281,282,283,284,285,286,287,288,289,290,291,292,293,294,295,296,297,298,299,300,318,319,320,321,332,333,334,335,336,337,338,339,354,355,356,357,358,359,360,361,362,363,364,365,370,371,372,373].includes(nrf52FirmwareVersion)&&n===5?'Giờ nằm ngang phía trên; lịch xé với ngày lớn, tháng, năm và âm lịch phía dưới.':nrf52FirmwareVersion===274&&n===5?calendarPortraitRow.description:[272,274,276,278,279,280,281,282,283,284,285,286,287,288,289,290,291,292,293,294,295,296,297,298,299,300,318,319,320,321,332,333,334,335,336,337,338,339,354,355,356,357,358,359,360,361,362,363,364,365,370,371,372,373].includes(nrf52FirmwareVersion)&&n===6?'Giờ lớn, thứ và ngày tháng phía trên; âm lịch và nhiệt độ phía dưới.':personal()&&n===5?artRow.description:personal()&&n===1?'Công việc được quản lý riêng trong mục Lịch cá nhân. Mặt này hiển thị giờ và lịch tháng.':upright?'Dựng đồng hồ theo chiều dọc. Giờ đỏ ở trên, phút đen ở dưới; thứ và ngày tháng ở cuối màn.':row===rows[0]&&label(row)!==row.name?'Giờ lớn với kiểu chữ 3D.':row.description;}
let formatChannel=null, formatValue=null;
function formatReady(){return typeof supportsHourFormat==='function' && supportsHourFormat() && !!device();}
function refreshFormat(){
 const row=$('format-row');
 if(!row)return;
 row.hidden=!formatReady();
 if(row.hidden){formatChannel=null;return;}
 if(formatChannel!==epdCharacteristic || formatValue!==nrf52HourBit){
  formatChannel=epdCharacteristic;
  formatValue=nrf52HourBit;
  $('format-hour').value=String(formatValue);
  $('format-state').textContent='Chọn định dạng rồi bấm Hiển thị trên đồng hồ. Với mặt tranh hoặc đếm ngược, bấm Lưu định dạng giờ rồi mở lại mặt đó.';
 }
 $('format-save').disabled=$('format-hour').disabled=busy||blocked()||!!nrf52WeekStartSendPromise;
}
async function saveFormat(same){
 if(!formatReady())return;
 same();
 if(formatChannel!==epdCharacteristic)throw Error('Hãy chọn lại định dạng sau khi kết nối.');
 const bit=Number($('format-hour').value);
 if(bit===nrf52HourBit)return;
 if(!await sendNrf52WeekStart(true,bit))throw Error('Chưa lưu được định dạng giờ. Hãy kết nối lại rồi thử lại.');
 same();formatValue=bit;
 $('format-state').textContent='Đã gửi định dạng '+(bit?'12 giờ':'24 giờ')+'. Mở lại mặt đồng hồ để áp dụng.';
 if(nrf52PanelProfile===0x21)await delay(500);
}
$('format-save')?.addEventListener('click',async()=>{
 if(busy||blocked()||!formatReady())return;
 const ch=epdCharacteristic;
 busy=true;refresh();$('zbox').disabled=true;
 try{
  await T.run(async()=>{
   const token=T.current(),same=()=>{T.guard(token);if(ch!==epdCharacteristic||!formatReady())throw Error('Kết nối đã thay đổi.');};
   same();await saveFormat(same);same();
   $('format-state').textContent='Đã chọn '+(nrf52HourBit?'12 giờ':'24 giờ')+'. Mở lại mặt đồng hồ để áp dụng.';
  });
 }catch(e){if(ch===epdCharacteristic)$('format-state').textContent=e.message;}
 finally{busy=false;$('zbox').disabled=false;refresh();}
});

function refresh(){
 refreshFormat();
 const d=device(),key=d?d.key+'-'+(typeof nrf52ReportedFirmwareVersion==='number'?nrf52ReportedFirmwareVersion:0):'preview-only';$('clock-face-controls').hidden=false;
 if(versionKey!==key){versionKey=key;$('clock-face-select').replaceChildren();availableRows().forEach((r,i)=>{const option=document.createElement('option');option.value=String(i);option.textContent=label(r);$('clock-face-select').append(option);});const current=d?availableRows().findIndex(r=>r.modes[d.big?1:0]===nrf52DisplayMode):0;$('clock-face-select').value=String(current<0?0:current);$('clock-face-status').textContent=d?'Chọn mẫu rồi bấm Hiển thị trên đồng hồ.':'Chỉ xem minh họa. Kết nối đồng hồ tương thích để áp dụng.';preview();}
 $('clock-face-availability').textContent=d?'Đã nhận diện đồng hồ '+(d.big?'2.9':'2.13')+' inch. Ảnh là mẫu minh họa dùng chung; ngày giờ thực tế theo đồng hồ.':typeof gattServer==='undefined'||!gattServer?.connected?'Bạn có thể xem mẫu trước khi kết nối đồng hồ.':unavailable();
 $('clock-face-select').disabled=busy||blocked();$('clock-face-apply').disabled=!d||busy||blocked();
}
async function apply(){
 if(busy||blocked())return;
 const d=device(),n=Number($('clock-face-select').value),row=availableRows()[n];if(!d||!row)return;
 busy=true;refresh();$('zbox').disabled=true;$('clock-face-status').textContent='Đang kiểm tra dữ liệu trên đồng hồ…';
 try{
  await T.run(async()=>{
   const token=T.current(),same=()=>{T.guard(token);if(device()?.key!==d.key||epdCharacteristic!==d.ch)throw Error('Kết nối đã thay đổi. Hãy chọn lại sau khi kết nối.');};
   same();if(!await T.facesReady())throw Error('Cần vào Cập nhật phần mềm → Cài đặt đồng hồ trước khi chọn giao diện.');same();
   await saveFormat(same); same();
   if(row.z){
     const plan=window.ZSmall.prepare(row.z);
     await window.SmallClockAlbum.zodiac(plan,same);
     return;
   }
   const mode=row.modes[d.big?1:0],stamp=Math.floor(Date.now()/1000),zone=Math.round(-new Date().getTimezoneOffset()/60);
   const packet=new Uint8Array([0x20,stamp>>>24&255,stamp>>>16&255,stamp>>>8&255,stamp&255,zone&255,mode|0x40]);
   await T.wait(window.EpdGattWrites.run(d.ch,async()=>{same();if(d.ch.writeValueWithResponse)await d.ch.writeValueWithResponse(packet);else await d.ch.writeValue(packet);}),token);
   same();nrf52DisplayMode=mode;
   $('clock-face-status').textContent='Đã gửi lựa chọn “'+label(row)+'”. Chờ màn hình làm mới xong; ngày giờ hiển thị theo thời điểm hiện tại.';
  });
 }catch(e){if(device()?.key===d.key)$('clock-face-status').textContent='Chưa hoàn tất: '+e.message;}
 finally{busy=false;$('zbox').disabled=false;refresh();}
}
$('clock-face-select').addEventListener('change',preview);$('clock-face-apply').addEventListener('click',apply);
$('clock-face-preview').onload=()=>{$('clock-face-preview-status').textContent='';};
$('clock-face-preview').onerror=()=>{$('clock-face-preview-status').textContent='Chưa tải được hình minh họa. Hãy tải lại trang.';};
window.ClockFacePicker={refresh,refreshPreview:preview,apply,supported:()=>!!device()};refresh();setInterval(refresh,500);
})();
