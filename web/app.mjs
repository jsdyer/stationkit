import {endpoint,findStations,labelFor,observation,statusFor,display,pixels,generate} from './model.mjs';
const $ = key=>document.getElementById(key);
const write=(id,s)=>$(id).textContent=s;
const context=$('oled').getContext('2d');
const template={};
let config, directory, station, report, sourceKind, controller;
const demo={iso:'2026-01-01 12:00Z',temp:12.5,rh:64};
const appDate=s=>s.slice(0,16).replace('T',' ')+' UTC';
const filename=()=>$('board').value==='pi'?'station.py':'station.ino';
function message(s,error=false) {
  $('feedback').dataset.error=String(error);
  write('feedback',s);
}
function render(){
  context.clearRect(0,0,128,64);
  $('download').disabled=true;
  $('record').hidden=!station;
  if(!station) {
    write('kind','No station');
    write('code','');write('recipe','Choose a station first.');write('credit','');
    write('readout','Choose a station or enter its MSC ID.');
    return;
  }
  const [id,name]=station;
  const board=$('board').value;
  const settings={id,board,label:labelFor($('label').value)||labelFor(name)||id,
    hero:$('hero').value,unit:$('unit').value,minutes:Number($('poll').value),
    stale:config.staleMinutes,address:$('address').value};
  const simulated=$('age').checked;
  const status=simulated?'STALE':sourceKind==='Latest report'?statusFor(report.t,settings.stale):
    sourceKind==='Saved sample'?'SAMPLE':'DEMO';
  const view=display(settings,report,status);
  const frame=pixels(view);
  context.fillStyle='#a1ffea';
  for(let i=0;i<frame.length;i++)if(frame[i])context.fillRect(i%128,Math.floor(i/128),1,1);
  write('kind',simulated?'Simulated stale':sourceKind);
  write('readout',[settings.label,status,view.major,view.minor,view.stamp].join(' · '));
  write('credit',report===demo?'Fictional test values. Choose Check latest for a real reading.':
    [report.name,report.provider,report.notice].filter(Boolean).join(' · '));
  $('record').href=sourceKind==='Saved sample'?'./config.json':endpoint(id);
  write('record',sourceKind==='Saved sample'?'Saved reports ↗':'GeoMet query ↗');
  write('code',generate(template[board],settings));
  write('download','↓ Download '+filename());
  write('recipe',board==='pi'?'Try --demo --console offline first. Normal mode contacts ECCC.':
    'The sketch starts in offline demo mode. Configure Wi-Fi in your local copy.');
  $('download').disabled=false;
}
function selectStation(rows,id){
  controller?.abort(); controller=null;
  station=rows.find(item=>item[0]===id);
  $('refresh').disabled=!station;
  $('age').checked=false;
  for(const b of $('examples').children) b.setAttribute('aria-pressed',String(b.dataset.station===id));
  if(!station) {
    $('label').value='';
    message('No match. Try a shorter name or a seven-character MSC ID.',true);
    render();return;
  }
  $('label').value=labelFor(station[1])||id;
  const sample=config.samples.find(s=>s.properties['msc_id-value']===id);
  report=sample?observation(sample.properties,id,Date.parse(sample.checked)):demo;
  sourceKind=sample?'Saved sample':'Demo values';
  message(sample?'Saved example from '+appDate(sample.checked)+'. Check latest for a new report.':
    'Preview uses test values. Check latest to verify the station before downloading.');
  render();
}
function choices(requested){
  const query=$('search').value.trim();
  const rows=findStations(directory.stations,query);
  const manual=!rows.length && /^[A-Z0-9]{7}$/i.test(query) && /[0-9]/.test(query);
  if(manual)rows.push([query.toUpperCase(),query.toUpperCase(),'Custom ID','']);
  write('count',manual?'Custom ID':rows.length+' of '+directory.stations.length);
  const select=$('station');
  select.replaceChildren(...rows.map(([id,name,region,call])=>new Option([name,region,call,id].filter(Boolean).join(' · '),id)));
  if(!rows.length)select.add(new Option('No match',''));
  select.disabled=!rows.length;
  select.value=requested||rows[0]?.[0]||'';
  select.onchange=()=>selectStation(rows,select.value);
  select.onchange();
}
async function checkLatest(){
  controller?.abort();
  const pending=new AbortController();controller=pending;
  const id=station[0];
  $('refresh').disabled=true;
  message('Checking '+id+' with ECCC GeoMet…');
  const timer=setTimeout(()=>pending.abort(),20000);
  try {
    const response=await fetch(endpoint(id),{signal:pending.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
    if(!response.ok)throw Error('GeoMet returned HTTP '+response.status+'.');
    const data=await response.json();
    if(controller!==pending)return;
    const reading=observation(data.features?.[0]?.properties,id);
    report=reading;
    sourceKind='Latest report';$('age').checked=false;
    if(station[2]==='Custom ID'&&$('label').value===id)$('label').value=labelFor(report.name)||id;
    message('Latest report for '+reading.name+' · '+reading.iso+'.');
    render();
  }catch(err){
    if(controller===pending)message((pending.signal.aborted?'Request timed out.':err.message)+' Preview unchanged.',true);
  }finally{
    clearTimeout(timer);
    if(controller===pending){controller=null;$('refresh').disabled=false;}
  }
}
async function loadFile(path){
  const response=await fetch('./'+path);
  if(!response.ok)throw Error('Missing '+path);
  return path.endsWith('.json')?response.json():response.text();
}
async function boot(){
  [config,directory,template.pi,template.esp]=await Promise.all(['config.json','stations.json','pi.txt','esp.txt'].map(loadFile));
  write('limit',config.staleMinutes);
  write('edition','GeoMet directory · '+directory.stations.length+' stations checked '+appDate(directory.checked)+'. Directory dates and observation times are separate.');
  for(const m of config.intervals)$('poll').add(new Option(m+' minutes',m));
  if(config.intervals.includes(30))$('poll').value='30';
  for(const sample of config.samples){
    const id=sample.properties['msc_id-value'];
    if(!directory.stations.some(s=>s[0]===id))continue;
    const button=document.createElement('button');
    button.dataset.station=id;
    button.textContent=sample.properties['stn_nam-value'].toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase()).replace(/ Cs$/,'');
    button.onclick=()=>{$('search').value='';choices(id);};
    $('examples').append(button);
  }
  $('search').oninput=()=>choices();
  $('refresh').onclick=checkLatest;
  for(const key of ['hero','unit','label','address','poll','age'])$(key).oninput=render;
  $('board').onchange=()=>{
    $('piSteps').open=$('board').value==='pi';
    $('espSteps').open=!$('piSteps').open;
    render();
  };
  $('download').onclick=()=>{
    const a=document.createElement('a');
    a.download=filename();a.href=URL.createObjectURL(new Blob([$('code').textContent],{type:'text/plain;charset=utf-8'}));
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  };
  choices(config.defaultId);
  setInterval(()=>{if(sourceKind==='Latest report')render();},30000);
}
boot().catch(()=>message('Could not load the directory or code templates. Reload to try again.',true));
