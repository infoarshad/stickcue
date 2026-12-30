(function(){
'use strict';
const C=window.StickCue,$=id=>document.getElementById(id);
const sample=`1
00:00:00,000 --> 00:00:02,200
Every great edit deserves clear captions.

2
00:00:02,100 --> 00:00:03,000
A little overlap can make the text difficult to read.

3
00:00:03,300 --> 00:00:03,600
Too fast.

4
00:00:04,000 --> 00:00:07,400
A clean subtitle workflow
helps the story breathe.

5
00:00:07,600 --> 00:00:10,200
One final review before delivery.
`;
let parsed=null,report=null,filter='all',page=0,selected=null,name='example',version=0,stale=true;
const count=50;
function setStatus(text,bad=false){$('status').textContent=text;$('status').classList.toggle('bad',bad);}
function rtStatus(text,bad=false){$('retimeStatus').textContent=text;$('retimeStatus').classList.toggle('bad',bad);}
function el(tag,text,cls){const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e}
function opts(){return {maxCps:$('cps').valueAsNumber,maxLine:$('line').valueAsNumber,maxLines:$('lines').valueAsNumber,minDuration:$('min').valueAsNumber,maxDuration:$('max').valueAsNumber,minGap:$('gap').valueAsNumber}}
function resetResults(){parsed=null;report=null;stale=true;selected=null;page=0;for(const id of ['cueCount','errorCount','warnCount','speed'])$(id).textContent='—';$('timeline').replaceChildren();$('parseProblems').replaceChildren();$('timeStart').textContent='00:00:00';$('timeEnd').textContent='00:00:00';$('exportSrt').disabled=true;$('exportCsv').disabled=true;$('prevPage').disabled=$('nextPage').disabled=true;$('pageInfo').textContent='Run preflight';$('rows').replaceChildren();let row=el('tr'),td=el('td','Run preflight to inspect cues.');td.colSpan=5;row.append(td);$('rows').append(row);rtStatus('');}
function run(){try{
 const text=$('source').value;if(text.length>5*1024*1024)throw new Error('File exceeds 5 MB text limit.');
 parsed=C.parse(text);report=C.audit(parsed,opts());stale=false;page=0;selected=null;
 $('cueCount').textContent=report.counts.cues.toLocaleString();$('errorCount').textContent=report.counts.errors.toLocaleString();$('warnCount').textContent=report.counts.warnings.toLocaleString();$('speed').textContent=report.counts.maxCps.toFixed(1);
 $('exportSrt').disabled=parsed.cues.length===0;$('exportCsv').disabled=false;
 setStatus(report.counts.cues+' parsed cues · '+report.issues.length+' issues'+(name==='example'?' · illustrative sample':'')+'.');rtStatus('');render();map();
 }catch(e){resetResults();setStatus(e.message,true);}
}
function markStale(){resetResults();setStatus('Source or rules changed. Run preflight again.');}
function loadText(text,label,fileBase){version++;$('source').value=text;$('filename').textContent=label;name=fileBase;$('offset').value=0;$('renumber').checked=false;run();}
async function loadFile(f){if(!f)return;if(f.size>5*1024*1024){setStatus('File exceeds 5 MB. Existing source preserved.',true);return;}if(!/\.srt$/i.test(f.name)){setStatus('Choose a UTF-8 .srt file. Existing source preserved.',true);return;}const mine=++version;try{const data=await f.arrayBuffer();const text=new TextDecoder('utf-8',{fatal:true}).decode(data);if(mine!==version)return;loadText(text,f.name,f.name.replace(/\.srt$/i,'')||'subtitles');}catch{if(mine===version)setStatus('File is not valid UTF-8 or could not be read. Existing source preserved.',true);}}
function render(){if(!report)return;const query=$('search').value.trim().toLowerCase();const pass=i=>filter==='all'||filter==='flagged'||i.severity===filter.slice(0,-1);
 const parsedBlocks=new Set(report.rows.map(c=>c.block));
 let malformed=report.issues.filter(i=>!parsedBlocks.has(i.block)&&pass(i)&&(!query||[i.block,i.code,i.detail].join(' ').toLowerCase().includes(query)));
 $('parseProblems').replaceChildren(...malformed.slice(0,25).map(i=>el('div','Block '+i.block+': '+i.detail,'problem')));if(malformed.length>25)$('parseProblems').append(el('p','Additional '+(malformed.length-25)+' malformed blocks are in the CSV report.','hint'));
 let rows=report.rows.filter(c=>(filter==='all'||(filter==='flagged'&&c.issues.length>0)||c.issues.some(i=>i.severity===filter.slice(0,-1)))&&(!query||[c.block,c.index,c.lines.join(' '),...c.issues.map(i=>i.code+' '+i.detail)].join(' ').toLowerCase().includes(query)));
 const pages=Math.max(1,Math.ceil(rows.length/count));page=Math.min(page,pages-1);$('rows').replaceChildren();for(const c of rows.slice(page*count,(page+1)*count)){const tr=el('tr');tr.dataset.block=String(c.block);if(selected===c.block)tr.classList.add('highlight-row');let timing=el('td'),id=el('b','Block '+c.block),ts=el('span',C.format(c.start)+' → '+C.format(c.end),'time');timing.append(id,ts);let qa=el('td');if(!c.issues.length)qa.append(el('span','Clean','pill'));else for(const issue of c.issues){const p=el('span',issue.code.replaceAll('-',' '),'pill '+issue.severity);p.title=issue.detail;p.setAttribute('aria-label',issue.code+': '+issue.detail);qa.append(p)}tr.append(timing,el('td',c.lines.join('\n')),el('td',(c.duration/1000).toFixed(2)+' s'),el('td',c.cps==null?'—':c.cps.toFixed(1)),qa);$('rows').append(tr)}
 if(!rows.length){let tr=el('tr'),td=el('td','No matching parsed cues.');td.colSpan=5;tr.append(td);$('rows').append(tr)}
 $('pageInfo').textContent=rows.length?('Showing '+(page*count+1)+'–'+Math.min(rows.length,(page+1)*count)+' of '+rows.length+' cues'):'No matching cues';$('prevPage').disabled=page===0;$('nextPage').disabled=page===pages-1;
}
function map(){const host=$('timeline');host.replaceChildren();let rows=report.rows.filter(c=>c.duration>0).sort((a,b)=>a.start-b.start||a.block-b.block).slice(0,100);if(!rows.length)return;const origin=rows[0].start,end=Math.max(...rows.map(c=>c.end)),span=Math.max(1,end-origin);$('timeStart').textContent=C.format(origin);$('timeEnd').textContent=C.format(end);
 rows.forEach((c,i)=>{const btn=el('button',String(c.block),'cue-bar'+(c.issues.length?' flag':''));btn.setAttribute('aria-label','Inspect block '+c.block);btn.title='Block '+c.block+' · '+c.lines.join(' ');btn.style.left=(100*(c.start-origin)/span)+'%';btn.style.width=(100*c.duration/span)+'%';btn.style.top=(4+(i%3)*20)+'px';btn.onclick=()=>{filter='all';$('search').value='';syncFilters();selected=c.block;page=Math.floor(report.rows.indexOf(c)/count);render();const target=$('rows').querySelector('[data-block="'+c.block+'"]');target?.scrollIntoView({block:'nearest',behavior:'instant'});};host.append(btn);});
}
function syncFilters(){document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)))}
function download(text,filename,type){const u=URL.createObjectURL(new Blob([text],{type})),a=el('a');a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);}
$('analyze').onclick=run;$('source').oninput=()=>{version++;name='pasted-captions';$('filename').textContent='Pasted / edited source';markStale();};
for(const id of ['cps','line','lines','min','max','gap'])$(id).oninput=markStale;
$('sample').onclick=()=>loadText(sample,'Example file','example');
$('clear').onclick=()=>{version++;$('source').value='';$('filename').textContent='No file';$('file').value='';name='subtitles';$('offset').value=0;$('renumber').checked=false;resetResults();setStatus('Ready for an SRT file.');};
$('file').onchange=e=>{loadFile(e.target.files?.[0]);e.target.value='';};
for(const event of ['dragover','dragenter'])$('drop').addEventListener(event,e=>{e.preventDefault();$('drop').classList.add('drag');});
$('drop').addEventListener('dragleave',()=>{$('drop').classList.remove('drag');});$('drop').addEventListener('drop',e=>{e.preventDefault();$('drop').classList.remove('drag');if(e.dataTransfer.files.length===1)loadFile(e.dataTransfer.files[0]);else setStatus('Choose one SRT file at a time.',true);});
$('drop').tabIndex=0;$('drop').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('file').click();}};
document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;selected=null;page=0;syncFilters();render();});
$('search').oninput=()=>{selected=null;page=0;render()};
$('prevPage').onclick=()=>{page--;render()};$('nextPage').onclick=()=>{page++;render()};
$('minus').onclick=()=>{$('offset').value=($('offset').valueAsNumber||0)-500;rtStatus('');};$('plus').onclick=()=>{$('offset').value=($('offset').valueAsNumber||0)+500;rtStatus('');};
$('offset').oninput=()=>rtStatus('');$('renumber').onchange=()=>rtStatus('');
$('exportSrt').onclick=()=>{if(!parsed||stale)return;try{if(report.issues.some(i=>['overlap','out-of-order'].includes(i.code))){if(!window.confirm('Timing overlaps or out-of-order cues will remain in the shifted export. Continue?'))return;}const data=C.shift(parsed,$('offset').valueAsNumber,{renumber:$('renumber').checked});download(data,name+'-retimed.srt','text/plain;charset=utf-8');rtStatus('Retimed copy downloaded. Original unchanged.');}catch(e){rtStatus(e.message,true)}};
$('exportCsv').onclick=()=>{if(!report||stale)return;download(C.reportCsv(report),name+'-qa.csv','text/csv;charset=utf-8');};
loadText(sample,'Example file','example');
})();
