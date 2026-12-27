// One key per line keeps additions from simultaneous scan tabs independent.
const prefix='qing-luli:correction:v1:';
const recipient='';
const el=id=>document.getElementById(id);

export function report(items) {
  const title='〔履歷勘誤〕共 '+items.length+' 條';
  const body=items.map(({note,ref},i)=>{
    const label=ref?'〔'+ref.name+' · '+ref.id+' · '+ref.person+'〕 ':'';
    return (i+1)+'. '+label+note;
  }).join('\n');
  const issue=new URL('https://github.com/liuyao12/qing-luli/issues/new');
  issue.searchParams.set('title',title);
  issue.searchParams.set('body',body);
  const mail='mailto:'+recipient+'?subject='+encodeURIComponent(title);
  const letter=mail+'&body='+encodeURIComponent(body.replaceAll('\n','\r\n'));
  // Long compose links may be silently truncated by an email app or browser.
  const pasteMail=letter.length>1800;
  const pasteIssue=issue.href.length>6500;
  if(pasteIssue) issue.searchParams.delete('body');
  return {body,github:issue.href,email:pasteMail?mail:letter,pasteMail,pasteIssue};
}

export function startDraft() {
  const box=el('proposal'), list=el('entries');
  let items=new Map(), reference=null, persistent=true;
  function unavailable(){
    persistent=false;
    el('storage-note').textContent='無法儲存到瀏覽器。這份清單只在本頁保留，請先複製全文再離開。';
  }
  function read(){
    if(!persistent) return;
    try {
      const saved=new Map();
      for(const key of Object.keys(localStorage).filter(k=>k.startsWith(prefix)).sort()){
        let item;
        try { item=JSON.parse(localStorage.getItem(key)); } catch { continue; }
        if(typeof item?.note==='string' && item.note.trim()) saved.set(key,item);
      }
      items=saved;
    } catch { unavailable(); }
  }
  function write(key,item){
    if(item) items.set(key,item);
    else items.delete(key);
    if(!persistent) return;
    try {
      if(item) localStorage.setItem(key,JSON.stringify(item));
      else localStorage.removeItem(key);
    } catch { unavailable(); }
  }
  function action(label,fn){
    const button=document.createElement('button');
    button.type='button';
    button.textContent=label;
    button.onclick=fn;
    return button;
  }
  function line(key,item){
    const li=document.createElement('li');
    if(item.ref){
      const link=document.createElement('a');
      link.href='?id='+encodeURIComponent(item.ref.id);
      link.textContent=item.ref.name+' · '+item.ref.id;
      link.title=item.ref.source;
      link.target='_blank';
      link.rel='noopener noreferrer';
      li.append(link,' ');
    }
    const note=document.createElement('span');
    note.textContent=item.note;
    const edit=action('修改',()=>{
      const text=window.prompt('修改這條勘誤',item.note)?.trim();
      if(!text) return;
      write(key,{...item,note:text.replace(/[\r\n]+/gu,' ')});
      render('已修改。');
    });
    const remove=action('移除',()=>{
      write(key,null);
      render('已移除一條。');
      el('feedback').append(action('復原',()=>{write(key,item);render('已復原。');}));
    });
    li.append(note,' ',edit,remove);
    return li;
  }
  function render(message=''){
    read();
    el('feedback').textContent=message;
    el('badge').textContent=el('total').textContent=items.size?'（'+items.size+'）':'';
    list.replaceChildren(...Array.from(items,([key,item])=>line(key,item)));
    el('send').hidden=!items.size;
    el('copy-status').textContent='';
    const out=report([...items.values()]);
    el('body').value=out.body;
    el('github').href=out.github;
    el('email').href=out.email;
    el('recipient').textContent=recipient
      ? '無需 GitHub 帳號，可直接寄至 '+recipient+'。'
      : '郵件草稿會填入主旨與勘誤，收件地址請自行填寫。';
    const paste=[out.pasteIssue?'GitHub':'',out.pasteMail?'電子郵件':''].filter(Boolean);
    el('length-note').hidden=!paste.length;
    el('length-note').textContent='清單較長，使用'+paste.join('或')+'時請先複製全文，開啟草稿後貼上。';
    if(paste.length) el('preview').open=true;
  }
  box.oninput=()=>box.setCustomValidity('');
  for(const link of [el('github'),el('email')]){
    link.onclick=event=>{
      if(!box.value.trim()) return;
      event.preventDefault();
      el('feedback').textContent='還有文字未加入清單，請先加入或清除。';
      box.focus();
    };
  }
  el('add').onsubmit=event=>{
    event.preventDefault();
    const lines=box.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
    if(!lines.length){
      box.setCustomValidity('請先填寫勘誤內容。');
      box.reportValidity();
      return;
    }
    const ref=el('attach').checked?reference:null;
    const batch=prefix+Date.now()+':'+crypto.randomUUID()+':';
    lines.forEach((note,i)=>write(batch+String(i).padStart(8,'0'),{note,ref}));
    box.value='';
    render('已加入 '+lines.length+' 條。');
    box.focus();
  };
  el('copy').onclick=async()=>{
    try {
      await navigator.clipboard.writeText(el('body').value);
      el('copy-status').textContent='已複製。';
    } catch {
      el('body').select();
      el('copy-status').textContent='已選取全文，請手動複製。';
    }
  };
  el('clear').onclick=()=>{
    if(!confirm('已送出或備份？確定清空這份勘誤清單？')) return;
    for(const key of items.keys()) write(key,null);
    render('已清空。');
  };
  window.addEventListener('storage',e=>{
    if(!e.key || e.key.startsWith(prefix)) render('已同步其他分頁的清單。');
  });
  window.addEventListener('pageshow',()=>render());
  render();
  return ref=>{
    reference=ref;
    el('witness').textContent=ref.name+'（'+ref.id+'）';
    el('reference').hidden=false;
  };
}
