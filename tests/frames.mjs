import fs from 'node:fs';
import {generate,pixels,display,observation,labelFor} from '../web/model.mjs';
const template=fs.readFileSync('web/pi.txt','utf8');
const samples=JSON.parse(fs.readFileSync('web/config.json','utf8')).samples;
const frames=[];
for(const {properties:p,checked} of samples){
  for(const unit of ['C','F']) for(const hero of ['temp','rh']) for(const status of ['OBS','STALE','CLOCK','ERROR']){
    const cfg={id:p['msc_id-value'],label:labelFor(p['stn_nam-value']),unit,hero,minutes:15,stale:120,address:'0x3C',board:'pi'};
    const now=Date.parse(checked);
    const bitmap=Array.from(pixels(display(cfg,observation(p,cfg.id,now),status)));
    frames.push({bitmap,status,p,now,py:generate(template,cfg)});
  }
}
console.log(JSON.stringify(frames));
