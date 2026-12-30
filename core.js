/* StickCue — deterministic subtitle preflight, no dependencies. */
(function(root,factory){ if(typeof module==='object'&&module.exports)module.exports=factory();else root.StickCue=factory();})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const defaults=Object.freeze({maxCps:20,maxLine:42,maxLines:2,minDuration:800,maxDuration:7000,minGap:0});
const limit=10000;
const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
function timestamp(value){
 const m=/^(\d{2,3}):([0-5]\d):([0-5]\d)[,.](\d{3})$/.exec(value.trim());
 if(!m)return null;return ((+m[1]*60 + +m[2])*60 + +m[3])*1000 + +m[4];
}
function format(ms){
 if(!Number.isSafeInteger(ms)||ms<0||ms>3599999999)throw new Error('Timestamp out of range.');
 const hour=Math.floor(ms/3600000), minute=Math.floor(ms/60000)%60,second=Math.floor(ms/1000)%60,milli=ms%1000;
 return [hour,minute,second].map(v=>String(v).padStart(2,'0')).join(':')+','+String(milli).padStart(3,'0');
}
function parse(input){
 const text=String(input??'').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
 const cues=[],problems=[],indexes=new Set();
 if(!text)return {cues,problems:[{block:0,code:'empty-file',detail:'No subtitle content.'}]};
 const blocks=text.split(/\n[ \t]*\n+/);
 if(blocks.length>limit)throw new Error('Limit: 10,000 subtitle blocks.');
 for(let i=0;i<blocks.length;i++){
  const lines=blocks[i].split('\n');let original=lines[0].trim();const hasIndex=/^\d+$/.test(original);
  const n=hasIndex?1:0;
  const timing=/^(\d{2,3}:[0-5]\d:[0-5]\d[,.]\d{3})\s*-->\s*(\d{2,3}:[0-5]\d:[0-5]\d[,.]\d{3})(?:[ \t]+(.*))?$/.exec(lines[n]?.trim()??'');
  if(!timing){problems.push({block:i+1,code:'invalid-timing',detail:'Missing or malformed timing line.'});continue;}
  const start=timestamp(timing[1]),end=timestamp(timing[2]),body=lines.slice(n+1);
  if(!body.some(t=>t.trim())){problems.push({block:i+1,code:'empty-cue',detail:'Cue has no subtitle text.'});continue;}
  if(!hasIndex)problems.push({block:i+1,code:'missing-index',detail:'No numeric SRT cue index.'});
  else if(indexes.has(original))problems.push({block:i+1,code:'duplicate-index',detail:'Repeated SRT cue index.'});
  if(hasIndex)indexes.add(original);
  const settings=timing[3]??'';
  cues.push({block:i+1,index:hasIndex?original:null,start,end,lines:body,settings});
 }
 return {cues,problems};
}
function graphemes(text){
 const clean=text.replace(/<\/?(?:i|b|u|s|font)(?:\s+[^<>]*?)?>/gi,'').replace(/&(?:amp|lt|gt|quot|apos|nbsp|#\d+|#x[0-9a-f]+);/gi,'x');
 return segmenter?Array.from(segmenter.segment(clean)).length:Array.from(clean).length;
}
function config(input={}){
 const x={...defaults,...input}; for(const k of Object.keys(defaults)){if(!Number.isFinite(x[k])||x[k]<0)throw new Error('Invalid '+k);}
 if(x.maxCps<=0||x.maxLine<1||x.maxLines<1||x.minDuration<1||x.maxDuration<x.minDuration)throw new Error('Check your QA thresholds.');return x;
}
function audit(parsed,options={}){
 const p=config(options),issues=parsed.problems.map(x=>({...x,severity:'error'}));
 let prev=null;let totalCps=0,maxCps=0,positive=0,validDuration=0;
 const report=[];
 for(const c of parsed.cues){
  const lengths=c.lines.map(graphemes), chars=lengths.reduce((a,b)=>a+b,0)+Math.max(0,lengths.length-1),duration=c.end-c.start;
  const cps=duration>0?chars*1000/duration:null;
  const row={...c,duration,chars,cps,maxLength:Math.max(...lengths),issues:[]};
  function add(code,detail,severity='warning'){const issue={block:c.block,code,detail,severity};issues.push(issue);row.issues.push(issue);}
  if(duration<=0)add('invalid-duration','End must be later than start.','error');
  else {
   totalCps+=cps;maxCps=Math.max(maxCps,cps);positive++;validDuration+=duration;
   if(duration<p.minDuration)add('too-short',`Duration ${duration} ms; minimum ${p.minDuration} ms.`);
   if(duration>p.maxDuration)add('too-long',`Duration ${duration} ms; maximum ${p.maxDuration} ms.`);
   if(cps>p.maxCps)add('reading-speed',`${cps.toFixed(1)} chars/s; maximum ${p.maxCps}.`);
  }
  if(c.lines.length>p.maxLines)add('line-count',`${c.lines.length} lines; maximum ${p.maxLines}.`);
  if(row.maxLength>p.maxLine)add('line-length',`${row.maxLength} chars on longest line; maximum ${p.maxLine}.`);
  if(prev&&c.start<prev.start)add('out-of-order',`Starts before cue block ${prev.block}.`,'error');
  prev=c;report.push(row);
 }
 let maxEnd=-1,maxEndBlock=0;
 for(const c of report.filter(c=>c.duration>0).sort((a,b)=>a.start-b.start||a.block-b.block)){
  if(maxEnd>c.start)issues.push({block:c.block,code:'overlap',detail:'Overlaps earlier-starting block '+maxEndBlock+' by '+(Math.min(c.end,maxEnd)-c.start)+' ms.',severity:'error'});
  else if(maxEnd>=0&&c.start-maxEnd<p.minGap)issues.push({block:c.block,code:'short-gap',detail:(c.start-maxEnd)+' ms gap; minimum '+p.minGap+' ms.',severity:'warning'});
  if(c.end>maxEnd){maxEnd=c.end;maxEndBlock=c.block;}
 }
 const map=new Map(report.map(c=>[c.block,c]));for(const issue of issues){const r=map.get(issue.block);if(r&&!r.issues.includes(issue))r.issues.push(issue);}
 return {rows:report,issues,counts:{cues:report.length,errors:issues.filter(i=>i.severity==='error').length,warnings:issues.filter(i=>i.severity==='warning').length,affected:new Set(issues.map(i=>i.block)).size,maxCps,averageCps:positive?totalCps/positive:0,duration:validDuration}};
}
function shift(parsed,offset=0,{renumber=false}={}){
 if(!Number.isSafeInteger(offset))throw new Error('Offset must be whole milliseconds.');
 const blockers=parsed.problems.filter(p=>!(renumber&&['missing-index','duplicate-index'].includes(p.code)));
 if(blockers.length)throw new Error('Repair malformed cues first, or enable renumber for index errors.');
 if(!parsed.cues.length)throw new Error('No cues to export.');
 const output=parsed.cues.map((c,i)=>{
  let start=c.start+offset,end=c.end+offset;if(start<0||end<=start)throw new Error(`Block ${c.block}: offset would create invalid timing.`);
  return (renumber?i+1:c.index)+'\n'+format(start)+' --> '+format(end)+(c.settings?' '+c.settings:'')+'\n'+c.lines.join('\n');
 });
 return output.join('\n\n')+'\n';
}
function csvCell(value){let s=String(value??'');if(/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
function reportCsv(a){const header=['Block','Severity','Issue','Detail','Cue text'],byBlock=new Map(a.rows.map(c=>[c.block,c]));return [header,...a.issues.map(i=>[i.block,i.severity,i.code,i.detail,byBlock.get(i.block)?.lines.join('\n')??''])].map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';}
return {defaults,parse,timestamp,format,graphemes,audit,shift,reportCsv,config,limit};
});
