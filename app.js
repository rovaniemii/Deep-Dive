(function(){


  function mk(tag, cls, html){ var e=document.createElement(tag); if(cls)e.className=cls; if(html!=null)e.innerHTML=html; return e; }
  function esc(s){ return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }

  function buildStepper(rootId, lines, steps, opts){
    var root=document.getElementById(rootId); if(!root) return;
    var el={}; root.querySelectorAll('[data-el]').forEach(function(n){ el[n.getAttribute('data-el')]=n; });
    var i=0;
    function frameHtml(f){
      var vars = f.vars && f.vars.length
        ? f.vars.map(function(v){return '<div class="vr">'+esc(v)+'</div>';}).join('')
        : '<div class="empty-v">(지역변수 없음)</div>';
      return '<div class="frame"><div class="nm">'+esc(f.name)+'</div>'+vars+'</div>';
    }
    function objHtml(o){
      var flds=(o.fields||[]).map(function(f){return '<div class="fld">'+esc(f)+'</div>';}).join('');
      var dead=o.dead?'<div class="tagdead">참조 없음 · GC 대상</div>':'';
      var label=o.obj?(esc(o.val)+' 객체'):esc(o.val);
      return '<div class="obj'+(o.dead?' dead':'')+'"><div class="id">'+esc(o.id)+'</div><div class="val">'+label+'</div>'+flds+dead+'</div>';
    }
    function render(){
      var s=steps[i];
      el.code.innerHTML = lines.map(function(ln,idx){
        return '<div class="ln'+(s.hl.indexOf(idx)>-1?' on':'')+'">'+(esc(ln)||'&nbsp;')+'</div>';
      }).join('');
      el.desc.textContent=s.desc;
      el.count.textContent=(i+1)+' / '+steps.length;

      el.stack.innerHTML = s.stack.length ? s.stack.map(frameHtml).join('') : '<div class="empty">비어 있음</div>';

      var heapHtml='';
      if(opts.method && el.method){
        el.method.innerHTML='<div class="methbox"><div class="nm">login() 바이트코드</div><div class="sub">로딩 후 계속 머묾</div></div>';
      }
      if(s.pool && s.pool.length){
        heapHtml += '<div class="pool"><div class="pool-label">String pool</div>'+
          s.pool.map(function(o){return '<div class="obj"><div class="id">'+esc(o.id)+'</div><div class="val">'+esc(o.val)+'</div></div>';}).join('')+'</div>';
      }
      if(s.heap && s.heap.length){ heapHtml += s.heap.map(objHtml).join(''); }
      el.heap.innerHTML = heapHtml || '<div class="empty">비어 있음</div>';

      root.querySelector('[data-act=prev]').disabled = i===0;
      root.querySelector('[data-act=next]').disabled = i===steps.length-1;
    }
    root.querySelector('[data-act=next]').addEventListener('click',function(){ if(i<steps.length-1){i++;render();} });
    root.querySelector('[data-act=prev]').addEventListener('click',function(){ if(i>0){i--;render();} });
    render();
  }

  buildStepper('st1',
    ['fun login() {','    val token = "abc123"','    requestUser(token)','}','','fun requestUser(token: String) {','    val userId = 1','}'],
    [
      {hl:[],stack:[],heap:[],desc:'Main Thread가 login()을 호출하기 직전. 스택도 힙도 비어 있어요.'},
      {hl:[0],stack:[{name:'login()',vars:[]}],heap:[],desc:'login() 호출 → 스택에 프레임 한 장이 쌓여요.'},
      {hl:[1],stack:[{name:'login()',vars:['token → @1']}],heap:[{id:'@1',val:'"abc123"'}],desc:'문자열 "abc123"은 힙에, token에는 참조(@1)만.'},
      {hl:[2,5],stack:[{name:'login()',vars:['token → @1']},{name:'requestUser()',vars:['token → @1']}],heap:[{id:'@1',val:'"abc123"'}],desc:'requestUser() 호출 → 새 프레임이 위에 쌓이고, 참조가 복사돼 같은 객체를 가리켜요.'},
      {hl:[6],stack:[{name:'login()',vars:['token → @1']},{name:'requestUser()',vars:['token → @1','userId = 1']}],heap:[{id:'@1',val:'"abc123"'}],desc:'userId = 1은 원시값이라 프레임에 값 그대로.'},
      {hl:[7],stack:[{name:'login()',vars:['token → @1']}],heap:[{id:'@1',val:'"abc123"'}],desc:'requestUser() 종료 → 맨 위 프레임이 통째로 제거(userId도 사라짐).'},
      {hl:[3],stack:[],heap:[{id:'@1',val:'"abc123"',dead:true}],desc:'login()도 종료 → 프레임 제거. "abc123"은 가리키는 게 없어 GC 대상.'}
    ], {});

  buildStepper('st2',
    ['fun login() {','    val id = 1','    val name = "Song"','    val user = User(name)','}'],
    [
      {hl:[],stack:[],heap:[],pool:[],desc:'클래스 로딩 시 login() 코드가 메서드 영역에 올라와 계속 머물러요. 호출 전이라 스택·힙은 비어 있어요.'},
      {hl:[0],stack:[{name:'login()',vars:[]}],heap:[],pool:[],desc:'login() 호출 → 스택에 프레임 생성. 코드는 메서드 영역 그대로(복사 안 함).'},
      {hl:[1],stack:[{name:'login()',vars:['id = 1']}],heap:[],pool:[],desc:'id = 1은 원시값이라 프레임에 직접 저장.'},
      {hl:[2],stack:[{name:'login()',vars:['id = 1','name → @s1']}],heap:[],pool:[{id:'@s1',val:'"Song"'}],desc:'"Song"은 String pool에, name에는 참조(@s1)만.'},
      {hl:[3],stack:[{name:'login()',vars:['id = 1','name → @s1','user → @h1']}],pool:[{id:'@s1',val:'"Song"'}],heap:[{id:'@h1',val:'User',obj:true,fields:['name → @s1']}],desc:'User 객체가 힙에 생기고, name 필드는 pool의 "Song"을 가리켜요.'},
      {hl:[4],stack:[],pool:[{id:'@s1',val:'"Song"'}],heap:[{id:'@h1',val:'User',obj:true,fields:['name → @s1'],dead:true}],desc:'login() 종료 → 프레임 제거. User는 GC 대상, "Song"은 pool에 계속 남아 재사용.'}
    ], {method:true});


function stepper(rootId, steps, render){
  const root = document.getElementById(rootId); if(!root) return;
  const el = {}; root.querySelectorAll('[data-e]').forEach(n=>el[n.getAttribute('data-e')]=n);
  let i = 0;
  function draw(){
    render(el, steps[i], i, steps.length);
    el.count && (el.count.textContent = (i+1)+" / "+steps.length);
    root.querySelector('[data-a=prev]').disabled = i===0;
    root.querySelector('[data-a=next]').disabled = i===steps.length-1;
  }
  root.querySelector('[data-a=next]').addEventListener('click',()=>{ if(i<steps.length-1){i++;draw();} });
  root.querySelector('[data-a=prev]').addEventListener('click',()=>{ if(i>0){i--;draw();} });
  draw();
}

/* ---------- race condition 스테퍼 ---------- */
stepper("rc", [
  {c:"0",aR:"—",aA:"대기",bR:"—",bA:"대기",act:null,bad:false,d:"공유 변수 count = 0. 두 스레드가 각각 count++ 하려 해요. count++ 는 read → 증가 → write 3단계예요."},
  {c:"0",aR:"0",aA:"count 읽음 → 0",bR:"—",bA:"대기",act:"A",bad:false,d:"Thread A가 count를 읽어요 → 0."},
  {c:"0",aR:"0",aA:"0 들고 있음",bR:"0",bA:"count 읽음 → 0 (아직!)",act:"B",bad:false,d:"Thread B도 읽어요. A가 아직 안 썼으니 여전히 0! 둘 다 0을 들게 됐어요."},
  {c:"1",aR:"0",aA:"0+1=1 기록 → count=1",bR:"0",bA:"0 들고 있음",act:"A",bad:false,d:"Thread A가 0+1=1 을 count=1 로 기록."},
  {c:"1",aR:"0",aA:"완료",bR:"0",bA:"0+1=1 기록 → count=1",act:"B",bad:true,d:"Thread B는 자기가 읽은 0 기준으로 1 기록 → A의 결과를 덮어써요."},
  {c:"1",aR:"0",aA:"완료",bR:"0",bA:"완료",act:null,bad:true,d:"최종 count = 1. 두 번 더했는데 1 — 잃어버린 갱신(lost update). 이게 레이스 컨디션."}
], (el,s)=>{
  el.cval.textContent = s.c;
  el.cval.style.color = s.bad ? "var(--coral-600)" : "var(--ink)";
  el.aR.textContent=s.aR; el.aA.textContent=s.aA; el.bR.textContent=s.bR; el.bA.textContent=s.bA;
  el.tA.classList.toggle("active", s.act==="A");
  el.tB.classList.toggle("active", s.act==="B");
  el.desc.textContent=s.d;
});

/* ---------- Continuation 스테퍼 ---------- */
const CT_LINES = ["launch(Dispatchers.Main) {","    val data = api.fetch()   // suspend","    text.value = data","}"];
stepper("ct", [
  {hl:[0],th:{t:"Main",s:"코루틴 시작",busy:true},cont:null,d:"Main 스레드가 코루틴 본문을 실행하기 시작해요."},
  {hl:[1],th:{t:"Main",s:"api.fetch() 호출 — 중단 지점",busy:true},cont:null,d:"실행하다 suspend 지점에 닿아요. 네트워크는 시간이 걸리니 여기서 멈춰야 해요."},
  {hl:[1],th:{t:"Main",s:"상태를 Continuation에 저장",busy:true},cont:{live:true},d:"살아남을 지역변수와 다음 위치(2번 줄)를 Continuation에 담아 힙에 저장. COROUTINE_SUSPENDED 반환."},
  {hl:[],th:{t:"Main",s:"풀려나 다른 일 처리 (자유)",busy:false},cont:{live:true},d:"Main 스레드는 코루틴을 놓고 풀로 돌아가 다른 일을 해요. 스레드가 '나간' 상태."},
  {hl:[],th:{t:"—",s:"대기 (네트워크 진행 중)",busy:false},cont:{live:true,ready:true},d:"응답 도착 → continuation.resume(data) 호출. 디스패처가 Main으로 돌아가 이어 실행하라 스케줄."},
  {hl:[2],th:{t:"Main",s:"Continuation 집어 재개",busy:true},cont:{live:true},d:"디스패처가 보낸 스레드가 저장된 위치와 data를 꺼내 2번 줄부터 이어 실행. 스레드가 '돌아온' 셈."},
  {hl:[3],th:{t:"Main",s:"완료",busy:true},cont:{dead:true},d:"코루틴 종료. Continuation은 더 쓸 일 없어 GC 대상."}
], (el,s)=>{
  el.code.innerHTML = CT_LINES.map((ln,idx)=>'<div class="ln'+(s.hl.includes(idx)?' on':'')+'">'+(esc(ln)||"&nbsp;")+'</div>').join("");
  el.desc.textContent = s.d;
  el.thread.innerHTML = '<div class="chip '+(s.th.busy?'busy':'free')+'"><div>'+esc(s.th.t)+'</div><div class="s2">'+esc(s.th.s)+'</div></div>';
  if(!s.cont){ el.cont.innerHTML = '<div class="muted-empty">아직 없음</div>'; }
  else {
    el.cont.innerHTML = '<div class="contbox'+(s.cont.dead?' dead':'')+'"><div class="ct">Continuation</div><div class="cf">data 자리 (예약)</div><div class="cf">다음 위치: 2번 줄</div>'+
      (s.cont.ready?'<div class="cn">resume(data) 준비됨</div>':'')+
      (s.cont.dead?'<div class="cn">참조 없음 · GC 대상</div>':'')+'</div>';
  }
});



/* ---- TOC + 진행률 + 체크 (페이지 공용) ---- */
var SECS = window.PAGE_SECS || [];
var DONE_KEY = window.DONE_KEY || 'android-study-done-v1';
var CKG='<svg viewBox="0 0 16 16" fill="none"><path d="M3 8.5L6.5 12L13 4.5" stroke="#0F8A6B" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
var CKW='<svg viewBox="0 0 16 16" fill="none"><path d="M3 8.5L6.5 12L13 4.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
var done=new Set();
try{var dr=localStorage.getItem(DONE_KEY);if(dr)done=new Set(JSON.parse(dr));}catch(e){}
function saveDone(){try{localStorage.setItem(DONE_KEY,JSON.stringify(Array.from(done)));}catch(e){}}
var tocOl=document.getElementById('toc'), lastG=null;
if(tocOl){
SECS.forEach(function(sx){
  if(sx.g && sx.g!==lastG){ lastG=sx.g; var gl=document.createElement('li'); gl.className='toc-group'; gl.textContent=sx.g; tocOl.appendChild(gl); }
  var li=document.createElement('li');
  li.innerHTML='<a href="#'+sx.id+'" data-toc="'+sx.id+'"><span class="n">'+sx.num+'</span>'+sx.t+'<span class="ck">'+CKG+'</span></a>';
  tocOl.appendChild(li);
  var s=document.getElementById(sx.id);
  if(s){ var head=s.querySelector('.sec-head'); if(head){ var tg=document.createElement('button'); tg.className='dtoggle';
    tg.innerHTML='<span class="bx">'+CKW+'</span>이해 완료'; head.appendChild(tg);
    tg.addEventListener('click',(function(id){return function(){ if(done.has(id))done['delete'](id); else done.add(id); saveDone(); applyDone(); };})(sx.id)); } }
});
if(window.HAS_FAQ){ var f=document.createElement('li'); f.innerHTML='<a href="#faq" data-toc="faq"><span class="n">✦</span>헷갈렸던 점</a>'; tocOl.appendChild(f); }
}
var ovrcount=document.getElementById('ovrcount'), ovrbar=document.getElementById('ovrbar');
function applyDone(){
  SECS.forEach(function(sx){ var on=done.has(sx.id); var s=document.getElementById(sx.id); if(s)s.classList.toggle('done',on);
    var lk=document.querySelector('[data-toc="'+sx.id+'"]'); if(lk)lk.classList.toggle('has-check',on); });
  var n=0; SECS.forEach(function(sx){ if(done.has(sx.id))n++; });
  var tot=SECS.length;
  if(ovrcount)ovrcount.textContent=n+' / '+tot+' 섹션';
  if(ovrbar)ovrbar.style.width=(tot?(n/tot*100):0)+'%';
}
applyDone();
var links=[].slice.call(document.querySelectorAll('[data-toc]'));
var secsEl=links.map(function(a){return document.getElementById(a.getAttribute('data-toc'));});
function spy(){var y=window.scrollY+150,cur=0;for(var k=0;k<secsEl.length;k++){if(secsEl[k]&&secsEl[k].offsetTop<=y)cur=k;}links.forEach(function(a,k){a.classList.toggle('active',k===cur);});}
window.addEventListener('scroll',spy,{passive:true});spy();
})();
