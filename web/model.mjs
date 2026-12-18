// A single bitmap alphabet for the browser, Python and Arduino displays.
// Each byte represents a five-pixel row, most significant pixel on the left.
export const font = {
 A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[15,16,16,16,16,16,15],
 D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],
 G:[15,16,16,19,17,17,15],H:[17,17,17,31,17,17,17],I:[14,4,4,4,4,4,14],
 J:[7,2,2,2,2,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],
 M:[17,27,21,21,17,17,17],N:[17,25,25,21,19,19,17],O:[14,17,17,17,17,17,14],
 P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],
 S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],
 V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,21,10],X:[17,17,10,4,10,17,17],
 Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],
 0:[14,17,19,21,25,17,14],1:[4,12,4,4,4,4,14],2:[14,17,1,2,4,8,31],
 3:[30,1,1,14,1,1,30],4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],
 6:[14,16,16,30,17,17,14],7:[31,1,2,4,8,8,8],8:[14,17,17,14,17,17,14],9:[14,17,17,15,1,1,14],
 '-':[0,0,0,31,0,0,0],'.':[0,0,0,0,0,6,6],':':[0,6,6,0,6,6,0],'%':[25,25,2,4,8,19,19],
 ' ':[0,0,0,0,0,0,0]
};
const columns = ['msc_id-value','stn_nam-value','date_tm-value','air_temp','air_temp-uom','rel_hum','rel_hum-uom','data_pvdr-value','data_attrib_not-value'];
export function endpoint(id) {
  if (!/^[0-9A-Z]{7}$/.test(id)) throw Error('Enter a seven-character MSC station ID.');
  return 'https://api.weather.gc.ca/collections/swob-realtime/items?f=json&limit=1&sortby=-date_tm-value&msc_id-value='+id+'&properties='+columns.join(',');
}

export function normal(s) {
  return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,' ').replace(/ +/g,' ').trim();
}
export function findStations(list, query) {
  const terms=normal(query).split(' ');
  return list.filter(row=>{const line=normal(row.join(' '));return terms.every(t=>line.includes(t));});
}
export function labelFor(s) { return normal(s).slice(0,13).trim(); }
const numeric = (x,min,max)=>Number.isFinite(x) && x>=min && x<=max;
export function observation(p,id,now=Date.now()) {
  if (!p || p['msc_id-value']!==id) throw Error('No matching SWOB station in the latest report.');
  const iso=p['date_tm-value'];
  const t=Date.parse(iso);
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/.test(iso) || !Number.isFinite(t) || t>now+300000 || new Date(t).toISOString().slice(0,19)!==iso.slice(0,19)) throw Error('Check the observation time or your device clock.');
  if (p['air_temp-uom']!=='°C' || !numeric(p.air_temp,-100,70)) throw Error('Latest report has no usable temperature in °C. Try another station.');
  return {id,iso:new Date(t).toISOString().slice(0,16).replace('T',' ')+'Z',t,temp:p.air_temp,
   rh:p['rel_hum-uom']==='%' && numeric(p.rel_hum,0,100) ? Math.round(p.rel_hum):null,
   provider:String(p['data_pvdr-value']||'ECCC'),notice:String(p['data_attrib_not-value']||''),name:String(p['stn_nam-value']||id)};
}
export function statusFor(t,minutes,now=Date.now()) {
  return now<t-300000?'CLOCK':now-t>=minutes*60000?'STALE':'OBS';
}
export function display({label,unit,hero},report,status){
 const t=(unit==='F'?report.temp*1.8+32:report.temp).toFixed(1)+unit;
 const rh=(report.rh===null?'--':report.rh)+'%';
 const major=hero==='rh'?rh:t;
 const minor=hero==='rh'?'TEMP '+t:'HUMIDITY '+rh;
 return {label,status,major,minor,stamp:report.iso};
}
export function pixels({label,status,major,minor,stamp}) {
 const a=new Uint8Array(128*64);
 function mark(x,y,c,k=1) {
   for (const char of c) {
     const rows=font[char]||font[' '];
     for(let r=0;r<7*k;r++) for(let col=0;col<5*k;col++){
       if(rows[Math.floor(r/k)] & (16>>Math.floor(col/k))) a[(y+r)*128+x+col]=1;
     }
     x+=6*k;
   }
 }
 function center(y,text,k){mark(Math.floor((128-(6*text.length-1)*k)/2),y,text,k);}
 mark(2,1,label);mark(127-status.length*6,1,status);
 for(let x=1;x<127;x++){a[10*128+x]=1;a[52*128+x]=1;}
 const k=major.length>5?3:4;
 center(k===4?13:16,major,k); center(43,minor,1);center(55,stamp,1);
 return a;
}
export function generate(template,settings){
 const {id,label,unit,hero,minutes,stale,address,board}=settings;
 const url=endpoint(id);
 if(!/^[A-Z0-9 ]{1,13}$/.test(label)||!['C','F'].includes(unit)||!['rh','temp'].includes(hero)||!['pi','esp'].includes(board)
    ||!['0x3C','0x3D'].includes(address)||![minutes,stale].every(v=>Number.isInteger(v)&&v>=15&&v<=1440)) throw Error('Check board and display choices.');
 const glyphs=board==='pi'?JSON.stringify(font):Array.from({length:59},(_,i)=>'{'+(font[String.fromCharCode(32+i)]||font[' ']).join(',')+'}').join(',\n');
 const config={ID:id,URL:url,LABEL:label,UNIT:unit,ADDRESS:address,HERO:hero,INTERVAL:minutes*60,STALE:stale*60,FONT:glyphs};
 return template.replace(/@@(\w+)@@/g,(_,key)=>{if(!Object.hasOwn(config,key))throw Error('Invalid template tag');return config[key];});
}
