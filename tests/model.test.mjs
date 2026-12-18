import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {observation,statusFor,display,pixels,findStations,labelFor,endpoint,generate} from '../web/model.mjs';
const read=path=>readFileSync(new URL('../web/'+path,import.meta.url),'utf8');
const stations=JSON.parse(read('stations.json')).stations;
const config=JSON.parse(read('config.json'));
const p=config.samples[0].properties;
const now=Date.parse(config.samples[0].checked);
const id=p['msc_id-value'];
const cfg={id,label:'SABLE ISLAND',minutes:30,stale:120,unit:'C',hero:'temp',board:'pi',address:'0x3C'};
test('samples match stations and observation times',()=>{
 assert.equal(new Set(stations.map(s=>s[0])).size,stations.length);
 for(const item of config.samples){
   const m=item.properties['msc_id-value'];
   assert.ok(stations.some(s=>s[0]===m));
   const r=observation(item.properties,m,Date.parse(item.checked));
   assert.ok(r.t<=Date.parse(item.checked));
 }
 for(const s of stations)assert.ok(endpoint(s[0]).includes(s[0]));
});
test('name matching, additional stations and short labels',()=>{
 const more=[...stations,['1234567','NOUVELLE ÎLE','Quebec','C111','MSC']];
 assert.equal(findStations(more,'ile nouvelle')[0][0],'1234567');
 assert.equal(findStations(more,'8202251')[0][3],'CYHZ');
 assert.ok(findStations(more,'CYHZ').length>=2);
 assert.equal(labelFor(' Montréal & Baie \n "x"'),'MONTREAL BAIE');
});
test('reject station substitution, wrong units, absent temperature and future reports',()=>{
 for(const change of [{'msc_id-value':'7654321'},{'air_temp-uom':'F'},{air_temp:null},{air_temp:true},{'date_tm-value':'XXXX'},{'date_tm-value':'2100-01-01T12:00:00Z'}]){
  assert.throws(()=>observation({...p,...change},id,now));
 }
 const report=observation({...p,air_temp:0,rel_hum:null},id,now);
 assert.equal(report.rh,null);
 const view=display({...cfg,unit:'F',hero:'rh'},report,'SAMPLE');
 assert.equal(view.major,'--%');
 assert.equal(view.minor,'TEMP 32.0F');
 assert.equal(statusFor(now,120,now+7199999),'OBS');
 assert.equal(statusFor(now,120,now+7200000),'STALE');
 assert.equal(statusFor(now,120,now-310000),'CLOCK');
 const array=pixels(view);
 assert.equal(array.length,128*64); assert.ok(array.reduce((a,b)=>a+b)>500);
});
test('downloaded code embeds only safe settings',()=>{
 for(const board of ['pi','esp']){
   const txt=read(board+'.txt');
   const out=generate(txt,{...cfg,board});
   assert.ok(out.includes(endpoint(id))&&!out.includes('@@')&&!out.includes('setInsecure'));
   assert.ok(out.includes('SABLE ISLAND')&&out.includes('1800'));
   for(const bad of [{id:'xxx&more='},{label:'bad"(){'},{minutes:1},{stale:'3+2'},{address:'0x11'},{unit:'J'}]){
     assert.throws(()=>generate(txt,{...cfg,board,...bad}));
   }
 }
});
