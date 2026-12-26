const el=id=>document.getElementById(id);
const index=new URL('/ren-wen/luli.html',location.origin);
const id=new URLSearchParams(location.search).get('id');
const img=el('page'),viewport=el('viewport');

function zoomControls() {
  let scale=1;
  function resize(factor,x=viewport.clientWidth/2,y=viewport.clientHeight/2) {
    const before=img.getBoundingClientRect(),outer=viewport.getBoundingClientRect();
    const u=(outer.left+x-before.left)/before.width,v=(outer.top+y-before.top)/before.height;
    scale=Math.max(1,Math.min(6,factor));
    const width=Math.min(viewport.clientWidth,viewport.clientHeight*img.naturalWidth/img.naturalHeight);
    img.style.width=width*scale+'px';
    img.style.cursor=scale>1?'zoom-out':'zoom-in';
    viewport.scrollTo(u*img.width-x,v*img.height-y);
    el('plus').disabled=scale>=6;
    el('minus').disabled=scale<=1;
    el('scale').value=Math.round(scale*100)+'%';
  }
  el('minus').onclick=()=>resize(scale/1.5);
  el('fit').onclick=()=>resize(1);
  el('plus').onclick=()=>resize(scale*1.5);
  img.onclick=event=>{
    const rect=viewport.getBoundingClientRect();
    resize(scale>1?1:2.5,event.clientX-rect.left,event.clientY-rect.top);
  };
  el('message').hidden=true;
  el('zoom').hidden=img.hidden=false;
  resize(1);
  window.addEventListener('resize',()=>resize(scale));
}

function citation(r) {
  const parts=(r.scan_part||'').split('-').map(p=>({right:'右頁',left:'左頁',upper:'上欄',lower:'下欄'})[p]||'');
  return '《'+r.book+'》第'+r.volume+'冊'+(r.locator_kind==='scan'?'影像':'頁')+
    r.printed_first+parts[0]+(parts[1]||r.printed_last!==r.printed_first?'–'+r.printed_last+(parts[1]||''):'')+
    (r.scan_part==='column'?'右起第'+(r.id.split('-')[3]||1)+'人':'')+
    (r.supplement_pages?.length?'、'+r.supplement_pages.join('、'):'');
}

function describe(r,rows) {
  const place=[r.banner,r.sheng==='直隸'&&/^順天府?$/.test(r.fu)?'':r.sheng,
    r.fu,r.zhou,r.ting,r.xian,r.ji].join('');
  const reading=[...r.names.map(n=>n.kind+n.form),r.rank_text,place||'籍貫待核',
    r.birth_text||r.age_text,r.birth_year?'（'+r.birth_year+'）':''].filter(Boolean).join('，').replace('，（','（');
  const source=citation(r);
  index.searchParams.set('q',id);
  index.hash=id;
  document.title=r.name+' · 清代履歷書影與勘誤';
  img.alt=r.name+'履歷首頁';
  el('source').textContent=source;
  el('name').textContent=r.name;
  el('reading').textContent=reading;
  const notes=[];
  if(r.book_id==='jz'&&Number(id.split('-')[2])<r.printed_first)
    notes.push('卷首缺頁，書影自現存第'+r.printed_first+'頁起。');
  if(r.group_basis) notes.push(r.group_basis);
  if(r.pending_review&&!notes.some(s=>s.includes('待核'))) notes.push('此條待核。');
  el('note').textContent=notes.join('');
  el('index').textContent='人文索引 · '+id;
  el('index').href=index.href;
  const related=rows.filter(other=>other.id!==r.id&&other.person_id===r.person_id);
  if(related.length){
    const details=document.createElement('details'),label=document.createElement('summary');
    label.textContent='同一人的其他出處（'+related.length+'）';
    details.append(label);
    for(const other of related){
      const link=document.createElement('a');
      link.href='?id='+encodeURIComponent(other.id);
      const same=(other.same_as||other.id)===(r.same_as||r.id);
      link.textContent=(same?'同版 · ':'')+other.name+' '+citation(other)+' ↗';
      link.target='_blank';
      link.rel='noopener noreferrer';
      details.append(link);
    }
    el('index').after(details);
  }
  el('status').hidden=true;
  el('info').hidden=false;
  const box=el('proposal');
  box.oninput=()=>box.setCustomValidity('');
  document.querySelector('form').onsubmit=event=>{
    event.preventDefault();
    if(!box.value.trim()){
      box.setCustomValidity('請先填寫更正內容。');
      box.reportValidity();
      return;
    }
    const issue=new URL('https://github.com/liuyao12/qing-luli/issues/new');
    issue.searchParams.set('title','〔履歷勘誤〕'+r.name+' · '+id);
    issue.searchParams.set('body',[
      source,'履歷編號 '+id+'　人物編號 '+r.person_id,
      '[人文索引]('+index.href+')'+(img.src?' · [首頁書影]('+img.src+')':''),
      '','現錄　'+r.name+'，'+reading,'','建議更正及依據','',box.value.trim()
    ].join('\n'));
    window.open(issue.href,'_blank','noopener,noreferrer');
  };
}

async function review(){
  if(!id){el('home').hidden=false;return;}
  el('review').hidden=false;
  const match=/^(jc|jz|[a-z]{2,5}\d{4})-(\d{3})-(\d{3})(?:-\d+)?$/.exec(id);
  if(!match){
    el('status').textContent='履歷編號格式不符，請由人文索引重新選取。';
    el('message').hidden=true;
    return;
  }
  try {
    const response=await fetch(new URL('data/qing-luli.json',index),{cache:'no-cache'});
    if(!response.ok) throw Error('Index unavailable');
    const rows=await response.json();
    const row=rows.find(r=>r.id===id&&r.book_id===match[1]);
    if(!row){
      el('status').textContent='此編號未列入公開索引。';
      el('message').hidden=true;
      return;
    }
    // Load a facsimile only for a witness in the current public index.
    if(['jc','jz'].includes(row.book_id)){
      img.onload=zoomControls;
      img.onerror=()=>{el('message').textContent='暫時無法載入首頁書影。';};
      img.src=match.slice(1).join('/')+'.webp';
    } else el('message').textContent='此條未附公開書影。';
    describe(row,rows);
  } catch {
    el('status').textContent='暫時無法讀取人文索引，請稍後重新整理。';
  }
}
review();
