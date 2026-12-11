(() => {
  'use strict';
  const KEY = 'little-art-museum-v1';
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const paths = {
    play:'M7 4v16l13-8z',
    frame:'M3 3h18v18H3z M3 16l6-6 5 5 3-3 4 4 M15 7h.01',
    arrow:'M4 12h16 M14 6l6 6-6 6', back:'M20 12H4 M10 6l-6 6 6 6',
    check:'M5 12l4 4L19 6',close:'M6 6l12 12 M6 18L18 6',
    help:'M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3 M12 17h.01 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
    book:'M12 5v16 M12 5C8 2 4 3 2 4v15c4-2 7-1 10 2 3-3 6-4 10-2V4c-2-1-6-2-10 1',
    search:'M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
    zoom:'M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M10 7v6 M7 10h6',
    minus:'M5 12h14',plus:'M5 12h14 M12 5v14',eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12 M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    pen:'M15 4l5 5 M4 15l12-12a2 2 0 0 1 5 5L9 20l-6 1 1-6',
    brush:'M14 5l5 5 M10 14l10-12 2 2-10 12 M11 15c-6-3-8 3-8 6 3 0 9-1 8-6',
    eraser:'M8 20l-5-5a2 2 0 0 1 0-3l9-9a2 2 0 0 1 3 0l6 6a2 2 0 0 1 0 3l-8 8H8 M7 8l9 9 M13 20h8',
    line:'M4 20L20 4',rect:'M3 4h18v16H3z',circle:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
    undo:'M8 4l-5 5 5 5 M3 9h11a7 7 0 0 1 0 14',redo:'M16 4l5 5-5 5 M21 9H10a7 7 0 0 0 0 14',
    trash:'M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
    download:'M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5',upload:'M12 16V4 M7 9l5-5 5 5 M4 16v5h16v-5',
    print:'M6 9V3h12v6 M6 17H3V9h18v8h-3 M6 14h12v7H6z M17 11h.01',
    expand:'M9 3H3v6 M15 3h6v6 M3 15v6h6 M21 15v6h-6',
    folder:'M3 5h7l2 3h9v13H3z',spark:'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7',
    leaf:'M20 3C5 2 2 7 4 15c4 7 16 4 16-12 M4 20l11-11',
    photo:'M3 3h18v18H3z M3 16l5-5 5 6 4-4 4 4 M15 7h.01',
    save:'M4 3h14l3 3v15H3V3h1 M7 3v6h10V3 M7 21v-8h10v8',
    info:'M12 11v6 M12 7h.01 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0'
  };
  const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name] || paths.frame}"/></svg>`;
  const fresh = () => ({version:1,stage:1,selected:null,name:'',className:'',number:'',entries:{}});
  let state = fresh(), filter = '전체', query = '', toastTimer, lastFocus, renderId = 0;
  let storageWarned = false, dbPromise, tool='brush', color='#354c3c', brushSize=18, medium='pencil', opacity=1;
  let canvas, painter, drawingId, canvasBusy=false;
  let galleryPage=0, galleryCapacity=0, studioPane='paint';
  let history=[], historyIndex=-1;
  const compositeCache=new Map(), brushPreviews=new Map();
  let imageCache = new Map(), saveChain=Promise.resolve(), lastSaveError=false;
  const artworkById = new Map([...ARTWORKS, ...ARCHIVED_ARTWORKS].map(a => [a.id, a]));
  const activeIds = new Set(ARTWORKS.map(a => a.id));
  const recordIds = [...artworkById.keys(), PREVIOUS_ARTWORK.id];

  function normalizeState(data) {
    const out=fresh(); out.stage=[1,2,3,4].includes(data.stage)?data.stage:1;
    const hasArchivedRecord = out.stage > 1 && artworkById.has(data.selected) && typeof data.entries?.[data.selected] === 'object' && data.entries[data.selected] !== null;
    out.selected = activeIds.has(data.selected) || hasArchivedRecord ? data.selected : null;
    for(const k of ['name','className','number']) out[k]=String(data[k]||'').slice(0,40);
    for(const id of recordIds) {
      const e=data.entries?.[id]; if(!e || typeof e!=='object') continue;
      out.entries[id]={answers:QUESTIONS.map((_,i)=>String(e.answers?.[i]||'').slice(0,1000)),feelings:Array.isArray(e.feelings)?e.feelings.filter(f=>FEELINGS.includes(f)):[],plans:[0,1,2].map(i=>String(e.plans?.[i]||'').slice(0,400)),ownTitle:String(e.ownTitle||'').slice(0,80),explanation:String(e.explanation||'').slice(0,800),mode:e.mode==='upload'?'upload':'draw',seenReport:!!e.seenReport,hasDrawing:!!e.hasDrawing,hasUpload:!!e.hasUpload};
      Object.assign(out.entries[id],{questionIndex:Number.isInteger(e.questionIndex)&&e.questionIndex>=0&&e.questionIndex<QUESTIONS.length?e.questionIndex:0,paperMode:e.paperMode==='blank'?'blank':e.paperMode==='sketch'?'sketch':e.hasDrawing?'blank':'sketch',sketchStrength:Number.isFinite(e.sketchStrength)?Math.min(1,Math.max(.1,e.sketchStrength)):.78,sketchDetail:e.sketchDetail==='detailed'?'detailed':'simple',medium:Object.hasOwn(ArtPainter.MEDIA,e.medium)?e.medium:'pencil',brushSize:Number.isFinite(e.brushSize)?Math.min(90,Math.max(2,e.brushSize)):18,opacity:Number.isFinite(e.opacity)?Math.min(1,Math.max(0,e.opacity)):.9});
    }
    if(!out.selected)out.stage=1;
    return out;
  }
  const savedImageKeys = new Set(recordIds.flatMap(id => [id+'-draw', id+'-upload']));
  const FEELINGS=['편안해요','신나요','궁금해요','쓸쓸해요','놀라워요','신비로워요'];
  // Normalize after FEELINGS is initialized (including saved emotion choices).
  try { const saved=JSON.parse(localStorage.getItem(KEY)); if(saved?.version===1)state=normalizeState(saved); } catch {state=fresh();}
  const art = () => artworkById.get(state.selected);
  const questionsFor = a => a.questions || QUESTIONS;
  function reportHeading(a,includeOwn) {
    if(a.media)return includeOwn?'조각에서 시작한 나의 작품':'나의 조각 감상 기록';
    return includeOwn?'명화에서 시작한 나의 작품':'나의 명화 감상 기록';
  }
  function entry() {
    if(!state.selected)return null;
    return state.entries[state.selected] ||= {questionIndex:0,answers:['','','','',''],feelings:[],plans:['','',''],ownTitle:'',explanation:'',mode:'draw',seenReport:false,hasDrawing:false,hasUpload:false,paperMode:'sketch',sketchStrength:.78,sketchDetail:'simple',medium:'pencil',brushSize:18,opacity:1};
  }
  function persist() {
    try {localStorage.setItem(KEY,JSON.stringify(state));}
    catch {if(!storageWarned){storageWarned=true;toast('이 기기에 자동 저장할 공간이 부족해요. 작업 파일을 저장해 주세요.',6500);}}
  }
  function toast(message, delay=3000) {const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),delay);}
  function identity() {return [state.className, state.number?`${state.number}번`:'',state.name||'이름: __________'].filter(Boolean).join('  ·  ');}
  function header() {
    const steps=['작품 고르기','감상 노트','감상 결과지','나만의 그림'];
    return `<header class="site-header">
      <button class="brand" data-action="go" data-stage="1" aria-label="나의 작은 미술관, 작품 고르기로"><span class="brand-mark"><img src="assets/lilies.jpg" alt=""></span><span class="brand-name">나의 작은 미술관</span></button>
      <nav class="step-nav" aria-label="활동 순서">${steps.map((label,i)=>`<button class="step-button ${state.stage===i+1?'active':''} ${state.stage>i+1?'done':''}" data-action="go" data-stage="${i+1}" ${state.stage===i+1?'aria-current="step"':''}><span class="step-num">${state.stage>i+1?icon('check'):i+1}</span><span>${label}</span></button>`).join('')}</nav>
      <div class="header-actions"><span class="save-indicator" id="saveIndicator">자동 저장</span><button class="text-button" data-action="workspace" aria-label="작업 저장과 불러오기">${icon('folder')}<span>내 작업</span></button><button class="text-button" data-action="guide" aria-label="수업 안내">${icon('book')}<span>수업 안내</span></button></div>
    </header>`;
  }
  function render() {
    painter?.destroy();
    painter=null;
    renderId++;
    document.body.classList.remove('studio-focused','toolbox-open');
    if(state.stage>1&&!art())state.stage=1;
    if(state.stage===1 && !activeIds.has(state.selected))state.selected=null;
    if(state.stage>2&&entry()?.answers.some(x=>!x.trim()))state.stage=2;
    const views=[['gallery',gallery],['look',appreciation],['report',report],['studio',studio]];
    const [page,view]=views[state.stage-1];
    $('#app').innerHTML=`<div class="shell">${header()}<main class="page-${page}" id="main" tabindex="-1">${view()}</main></div>`;
    if(state.stage===1)refreshCards();
    if(state.stage===4&&entry().mode==='draw'){updateBrushPreview();initCanvas();}
    persist();
  }
  function gallery() {
    const cats=['전체','움직이는 조각','자연과 풍경','사람과 표정','일상과 이야기','색과 모양','우리 그림'];
    return `<section class="gallery-hero" aria-labelledby="pickTitle">
      <div class="hero-words"><h1 id="pickTitle">마음이 머무는 작품</h1><p>그림과 움직이는 조각을 둘러보고, 더 오래 바라보고 싶은 작품을 골라요.</p></div>
      <button class="hero-credit" data-action="zoom" data-id="lilies" aria-label="클로드 모네의 수련 전체 보기">클로드 모네 〈수련〉 ${icon('zoom')}</button>
    </section>
    <section class="gallery-content" aria-label="작품 전시실">
      <div class="gallery-tools"><div class="filters" role="group" aria-label="작품 주제">${cats.map(c=>`<button class="filter" data-action="filter" data-filter="${c}">${c}</button>`).join('')}</div>
      <label class="search">${icon('search')}<input type="search" id="artSearch" placeholder="작품·작가 찾기" aria-label="작품 이름이나 작가 찾기" value="${esc(query)}"></label></div>
      <div class="gallery-grid" id="galleryGrid"></div>
      <footer class="gallery-foot"><div class="gallery-source"><button class="text-button" data-action="sources" aria-label="작품과 이미지 출처">${icon('info')}<span>작품 출처</span></button></div>
        <div class="pager" aria-label="전시실 페이지"><button class="icon-button" data-action="gallery-page" data-dir="-1" aria-label="이전 작품 목록">${icon('back')}</button><span id="galleryPage" aria-live="polite"></span><button class="icon-button" data-action="gallery-page" data-dir="1" aria-label="다음 작품 목록">${icon('arrow')}</button></div>
        <div class="selection-bar" id="selectionRoot" aria-label="선택한 작품"></div>
      </footer>
    </section>`;
  }
  function filteredArts(){return ARTWORKS.filter(a=>(filter==='전체'||a.category===filter)&&`${a.title} ${a.artist} ${a.category} ${a.tag}`.includes(query.trim()));}
  function galleryCounts() {
    const css=getComputedStyle(document.documentElement);
    const cols=parseInt(css.getPropertyValue('--gallery-cols'),10)||4;
    const rows=parseInt(css.getPropertyValue('--gallery-rows'),10)||2;
    return {cols,capacity:cols*rows};
  }
  function artCard(a) {
    const selected=state.selected===a.id;
    return `<article class="art-card ${selected?'selected':''}" data-card="${a.id}" style="--mat:${a.color}">
      <button class="art-select" data-action="select" data-id="${a.id}" aria-pressed="${selected}" aria-label="${esc(a.title)} · ${esc(a.artist)} 선택">
        <span class="art-window">${a.media
          ? `<span class="film-poster film-tile" aria-hidden="true"><span class="film-play">${icon('play')}</span><span>영상으로 보는 조각</span></span>`
          : `<img src="${a.image}" alt="" draggable="false">`}</span>
        <span class="art-label"><strong>${esc(a.title)}</strong><span>${esc(a.artist)} · ${esc(a.year)}</span></span>
      </button>
      <button class="card-zoom" data-action="zoom" data-id="${a.id}" aria-label="${esc(a.title)} ${a.media?'감상 영상 열기':'크게 보기'}">${icon(a.media?'play':'zoom')}</button>
      <span class="selected-badge" ${selected?'':'hidden'}>${icon('check')} 선택한 작품</span>
    </article>`;
  }
  function selectionBar(){
    const a=art();
    return `${a?`<strong>${esc(a.title)}</strong>`:''}<button class="btn primary" data-action="go" data-stage="2" ${a?'':'disabled'}>이 작품 감상하기 ${icon('arrow')}</button>`;
  }
  function refreshCards(){
    const grid=$('#galleryGrid');
    if(!grid)return;
    const list=filteredArts(), {cols,capacity}=galleryCounts();
    const pages=Math.max(1,Math.ceil(list.length/capacity));
    galleryPage=Math.max(0,Math.min(galleryPage,pages-1));
    galleryCapacity=capacity;
    const visible=list.slice(galleryPage*capacity,(galleryPage+1)*capacity);
    grid.style.setProperty('--shown-cols',Math.max(1,Math.min(visible.length,cols)));
    grid.style.setProperty('--shown-rows',Math.max(1,Math.ceil(visible.length/cols)));
    grid.classList.toggle('few-artworks',visible.length>0&&visible.length<cols);
    grid.innerHTML=visible.length?visible.map(artCard).join(''):'<div class="empty-state"><p>찾는 작품이 없어요.</p><button class="btn" data-action="reset-search">모든 작품 보기</button></div>';
    $('#galleryPage').textContent=`${galleryPage+1} / ${pages}`;
    for(const b of $$('[data-action="gallery-page"]'))b.disabled=b.dataset.dir==='-1'?galleryPage===0:galleryPage>=pages-1;
    for(const b of $$('.filter')){
      const selected=b.dataset.filter===filter;
      b.classList.toggle('active',selected);b.setAttribute('aria-pressed',selected);
    }
    $('#selectionRoot').innerHTML=selectionBar();
  }
  function filmPanel(a) {
    return `<div class="film-poster film-panel">
      <div class="film-controls"><span class="film-provider">${esc(a.media.provider)}</span>
        <a class="film-main" href="${esc(a.media.video)}" target="_blank" rel="noopener noreferrer">${icon('play')}교과서 영상 보기</a>
        <a class="film-alternate" href="${esc(a.media.alternate)}" target="_blank" rel="noopener noreferrer">그랑 팔레 영상 보기</a>
        <p>영상을 본 뒤 이 탭으로 돌아오세요.</p></div></div>`;
  }
  function viewer(a) {
    return `<section class="art-viewer" aria-label="선택한 작품" style="--mat:${a.color}">
      ${a.media ? filmPanel(a) : `<div class="viewer-frame"><button class="viewer-image" data-action="zoom" data-id="${a.id}" aria-label="${esc(a.title)} 크게 보기"><img src="${a.image}" alt="${esc(a.title)} · ${esc(a.artist)}"></button><button class="viewer-zoom btn small" data-action="zoom" data-id="${a.id}">${icon('zoom')}크게 보기</button></div>`}
      <div class="viewer-caption"><div><h2>${esc(a.title)}</h2><p>${esc(a.artist)} · ${esc(a.year)} · ${esc(a.medium)}</p></div><button class="text-button" data-action="art-story">${icon('book')}작품 이야기·출처</button></div>
      <p class="looking-tip">${icon('eye')}<span>${esc(a.look)}</span></p>
    </section>`;
  }
  function questionCard(q,i,e,a) {
    const active=e.questionIndex===i;
    return `<div class="question-card" id="question${i}" ${active?'':'hidden'}>
      <label class="question-title" for="answer${i}">${q.title}</label><p class="hint" id="hint${i}">${esc(a.questionHints?.[i] || q.hint)}</p>
      ${i===3?`<div class="feelings" role="group" aria-label="떠오르는 느낌 낱말">${FEELINGS.map(f=>`<button class="feeling ${e.feelings.includes(f)?'active':''}" data-action="feeling" data-feeling="${f}" aria-pressed="${e.feelings.includes(f)}">${f}</button>`).join('')}</div>`:''}
      <textarea id="answer${i}" data-field="answer" data-index="${i}" maxlength="1000" placeholder="작품을 보며 떠오른 생각을 써요." aria-describedby="hint${i} count${i}">${esc(e.answers[i])}</textarea>
      <div class="question-help"><details class="starter"><summary>첫 문장 도움</summary><p>${esc(q.starter)}</p></details><span class="word-count" id="count${i}">${e.answers[i].length} / 1000</span></div>
    </div>`;
  }
  function appreciation() {
    const a=art(),e=entry();
    return `<div class="appreciate-layout">${viewer(a)}
      <section class="questions" aria-labelledby="notebookTitle">
        <header class="notebook-head"><h1 id="notebookTitle">나의 감상 노트</h1><span id="questionProgress">${e.answers.filter(t=>t.trim()).length} / 5 기록했어요</span></header>
        <nav class="question-tabs" aria-label="질문 선택">${QUESTIONS.map((q,i)=>`<button class="question-tab" data-action="question" data-index="${i}" aria-label="${i+1}번째 질문"${e.questionIndex===i?' aria-current="step"':''} data-answered="${Boolean(e.answers[i].trim())}"><span>${i+1}</span></button>`).join('')}</nav>
        <div class="question-content">${questionsFor(a).map((q,i)=>questionCard(q,i,e,a)).join('')}</div>
        <div class="question-nav" id="questionNav">${questionNav(e.questionIndex)}</div>
      </section></div>`;
  }
  function questionNav(i){
    return `<button class="btn quiet" data-action="${i?'question':'go'}" ${i?`data-index="${i-1}"`:'data-stage="1"'}>${icon('back')}${i?'이전 질문':'작품 고르기'}</button>
      ${i<QUESTIONS.length-1?`<button class="btn primary" data-action="question" data-index="${i+1}">다음 질문 ${icon('arrow')}</button>`:`<button class="btn primary" data-action="go" data-stage="3">감상 결과지 만들기 ${icon('arrow')}</button>`}`;
  }
  function showQuestion(i,focusTitle=false){
    if(!Number.isInteger(i)||i<0||i>=QUESTIONS.length)return;
    const e=entry();e.questionIndex=i;
    for(const [j,card] of $$('.question-card').entries())card.hidden=j!==i;
    for(const [j,tab] of $$('.question-tab').entries()){
      if(j===i)tab.setAttribute('aria-current','step');else tab.removeAttribute('aria-current');
      tab.dataset.answered=Boolean(e.answers[j].trim());
    }
    $('#questionNav').innerHTML=questionNav(i);
    $('.question-content').scrollTop=0;
    if(focusTitle){const title=$(`#question${i} .question-title`);title.tabIndex=-1;title.focus({preventScroll:true});}
    persist();
  }
  function paperHTML(includeOwn=false) {const a=art(),e=entry(),own=e.mode==='draw'?compositeCache.get(a.id)||imageCache.get(`${a.id}-draw`):imageCache.get(`${a.id}-upload`);return `<article class="paper-sheet"><div class="paper-title"><div><div class="eyebrow">MY LITTLE ART MUSEUM</div><h2>${reportHeading(a,includeOwn)}</h2></div><div class="paper-stamp">${includeOwn?'나만의<br>작은 전시':a.media?'눈으로 따라간<br>움직임':'마음으로<br>바라본 그림'}</div></div><p class="paper-identity identity-preview">${esc(identity())}</p><div class="paper-art">${a.media?`<a class="paper-qr" href="${esc(a.media.video)}" target="_blank" rel="noopener noreferrer"><img src="${a.media.qr}" alt="스트라빈스키 분수 감상 영상 QR 코드"><span>교과서 감상 영상</span></a>`:`<img src="${a.image}" alt="${esc(a.title)}">`}<div><small class="muted">${a.media?'내가 고른 조각':'내가 고른 명화'}</small><h3>${esc(a.title)}</h3><p>${esc(a.artist)}<br>${esc(a.year)} · ${esc(a.medium)}</p></div></div>${questionsFor(a).map((q,i)=>`<section class="paper-answer"><h3>0${i+1}. ${esc(q.title)}</h3><p>${esc(e.answers[i])}</p></section>`).join('')}${includeOwn?`<h3 class="paper-section-title">나만의 그림으로 다시 표현해요</h3>${own?`<img class="paper-own-image" src="${own}" alt="${esc(e.ownTitle||'나의 재해석 작품')}">`:'<div class="paper-placeholder">아직 그림이 없어요.</div>'}<section class="paper-answer"><h3>나의 작품 제목</h3><p>${esc(e.ownTitle)}</p></section>${['원작에서 남기고 싶은 특징','새롭게 바꾼 부분','내 그림에 담고 싶은 이야기'].map((q,i)=>`<section class="paper-answer"><h3>${q}</h3><p>${esc(e.plans[i]||'기록하지 않았어요.')}</p></section>`).join('')}<section class="paper-answer"><h3>내 작품을 소개해요</h3><p>${esc(e.explanation)}</p></section>`:''}${paperCredit(a,includeOwn && e.mode==='draw' && e.paperMode==='sketch')}</article>`;}
  function identityForm(){return `<label class="field-label" for="studentClass">학년·반 <span class="small muted">(선택)</span></label><input id="studentClass" data-field="className" value="${esc(state.className)}" maxlength="40" placeholder="예: 4학년 3반"><div class="form-pair"><div><label class="field-label" for="studentNumber">번호 <span class="small muted">(선택)</span></label><input id="studentNumber" data-field="number" value="${esc(state.number)}" inputmode="numeric" maxlength="10" placeholder="번호"></div><div><label class="field-label" for="studentName">이름</label><input id="studentName" data-field="name" value="${esc(state.name)}" maxlength="30" placeholder="내 이름"></div></div>`;}
  function report(){
    return `<aside class="report-sidebar"><h1>나의 감상 결과지</h1><div class="report-details"><div class="identity-fields">${identityForm()}</div><div class="report-actions"><button class="btn" data-action="export-report">${icon('download')}결과지 PNG</button><button class="btn" data-action="print-report">${icon('print')}인쇄 · PDF</button><button class="btn primary" data-action="go" data-stage="4">나만의 그림 그리기 ${icon('arrow')}</button><button class="text-button" data-action="go" data-stage="2">${icon('back')}감상 내용 고치기</button></div></div></aside>
      <div id="reportPreview" tabindex="0" aria-label="감상 결과지 미리보기">${paperHTML()}</div>`;
  }
  const PALETTE=[['#354c3c','짙은 초록'],['#222831','검정'],['#777d77','회색'],['#ffffff','흰색'],['#cc6261','빨강'],['#ed9e7e','살구'],['#efc46f','노랑'],['#9eb679','연두'],['#5f927a','초록'],['#749cbb','하늘'],['#6a75a0','파랑'],['#a483a3','보라']];
  function paintControls(a){
    const materials=Object.entries(ArtPainter.MEDIA);
    const transparency=Math.round((1-opacity)*100);
    for(const [key] of materials)if(!brushPreviews.has(key))brushPreviews.set(key,ArtPainter.preview(key));
    const tools=[['brush','붓'],['eraser','지우개'],['line','직선'],['rect','네모'],['circle','원']];
    return `<div class="paint-with-reference"><div class="paint-controls">
      <section class="materials"><h2>미술 재료</h2><div class="media-tools" role="group" aria-label="질감이 다른 미술 재료">${materials.map(([key,m])=>`<button class="medium-button ${key===medium?'active':''}" data-action="medium" data-medium="${key}" aria-pressed="${key===medium}" title="${esc(m.hint)}"><img src="${brushPreviews.get(key)}" alt=""><span>${m.label}</span></button>`).join('')}</div></section>
      <section class="brush-settings" aria-label="붓 조절">
        <button type="button" class="brush-sample-row" data-action="compare-brushes" aria-haspopup="dialog" aria-label="같은 색으로 붓자국 비교하기"><span>붓자국 비교 ${icon('zoom')}</span><span class="sample-paper"><canvas id="brushSample" width="232" height="66" aria-label="현재 붓자국 미리보기"></canvas></span></button>
        <label class="range-control" for="brushSize">굵기<input id="brushSize" type="range" min="2" max="90" value="${brushSize}"><span id="brushSizeValue">${brushSize}</span></label>
        <div class="transparency-control"><div class="transparency-title"><label for="brushTransparency">브러시 투명도</label><span id="transparencyValue">${transparency}%</span></div>
          <input type="range" id="brushTransparency" min="0" max="100" step="1" value="${transparency}" aria-valuetext="${transparency}% 투명" aria-describedby="transparencyScale">
          <div class="transparency-scale" id="transparencyScale"><span>0% 진하게</span><span>100% 투명하게</span></div>
        </div>
      </section>
      <section class="colors"><div class="dock-heading"><h2>색 고르기</h2><label class="custom-picker"><input type="color" id="customColor" value="${color}" aria-label="다른 색 고르기">${icon('plus')}다른 색</label></div><div class="color-row" role="group" aria-label="그림 색">${PALETTE.map(([c,label])=>`<button class="swatch ${color===c?'active':''}" data-action="color" data-color="${c}" style="--swatch:${c}" title="${label}" aria-label="${label} 색" aria-pressed="${color===c}"></button>`).join('')}</div></section>
      <section class="tool-group"><h2>그리기 도구</h2><div class="draw-toolbar" role="group" aria-label="그리기 도구">${tools.map(([t,label])=>`<button class="tool ${tool===t?'active':''}" data-action="tool" data-tool="${t}" aria-label="${label}" aria-pressed="${tool===t}">${icon(t)}<span>${label}</span></button>`).join('')}</div></section>
    </div><button class="palette-reference" data-action="${a.media?'design-zoom':'zoom'}" data-id="${a.id}" aria-label="${esc(a.media?.study||a.title)} 참고 그림 크게 보기"><img src="${a.image}" alt=""><span>${icon('zoom')}${a.media?'창작 설계 예시':esc(a.title)}</span></button></div>`;
  }
  function paperControls(a,e){
    return `<div class="reference-controls">
      <button class="reference-preview" data-action="${a.media?'design-zoom':'zoom'}" data-id="${a.id}" aria-label="${esc(a.media?.study||a.title)} 크게 보기"><img src="${a.image}" alt="${esc(a.media?.study||a.title)}"><span>${icon('zoom')}${a.media?'설계 예시 크게 보기':'원작 크게 보기'}</span></button>
      <div class="reference-caption"><h2>${esc(a.media?.study||a.title)}</h2><p>${a.media?'나의 작은 미술관 · 창작 설계 예시':esc(a.artist)+' · '+esc(a.year)}</p></div>
      ${e.mode==='draw'?`<div class="paper-options"><h2>도화지 선택</h2><div class="paired" role="group" aria-label="도화지 선택"><button data-action="paper" data-paper="sketch" aria-pressed="${e.paperMode==='sketch'}">${icon('frame')}${a.media?'조각 설계 도안':'명화 스케치'}</button><button data-action="paper" data-paper="blank" aria-pressed="${e.paperMode==='blank'}">${icon('rect')}빈 도화지</button></div>
      <div id="sketchOptions" class="${e.paperMode==='blank'?'hidden':''}"><div class="paired subtle" role="group" aria-label="선의 자세한 정도"><button data-action="sketch-detail" data-detail="simple" aria-pressed="${e.sketchDetail==='simple'}">간단한 선</button><button data-action="sketch-detail" data-detail="detailed" aria-pressed="${e.sketchDetail==='detailed'}">자세한 선</button></div>
      <label class="range-control" for="sketchStrength">스케치 선<input type="range" id="sketchStrength" aria-label="스케치 선 진하기" min="10" max="100" value="${Math.round(e.sketchStrength*100)}"><span id="sketchStrengthValue">${Math.round(e.sketchStrength*100)}%</span></label></div></div>`:''}
      <button class="btn sketch-download" data-action="export-sketch">${icon('download')}${a.media?'설계 도안 저장':'스케치 저장'}</button>
    </div>`;
  }
  function studioNotes(a,e){
    return `<div class="studio-notes"><label class="field-label" for="ownTitle">나의 작품 제목</label><input id="ownTitle" data-field="ownTitle" maxlength="80" value="${esc(e.ownTitle)}" placeholder="내 그림에 어울리는 제목"><label class="field-label" for="explanation">내 작품을 소개해요</label><textarea id="explanation" data-field="explanation" maxlength="800" placeholder="원작의 어떤 점을 어떻게 바꾸었나요?">${esc(e.explanation)}</textarea>
      <details class="plan-details"><summary>나의 재해석 계획</summary><p>${esc(a.prompt)}</p>${['남기고 싶은 특징','다르게 표현할 부분','내 그림에 담고 싶은 이야기'].map((l,i)=>`<label class="field-label" for="plan${i}">${l}</label><textarea id="plan${i}" data-field="plan" data-index="${i}" maxlength="400" placeholder="${['색, 선, 모양, 구도 등','배경, 색, 인물, 시간 등','나의 경험이나 마음 등'][i]}">${esc(e.plans[i])}</textarea>`).join('')}</details></div>`;
  }
  function studio(){
    const a=art(),e=entry(),draw=e.mode==='draw';
    const paper=ArtPainter.paperSize(a.image);
    medium=e.medium;brushSize=e.brushSize;opacity=e.opacity;
    const paperTab=a.media?'설계 도안':draw?'원작·도화지':'원작·스케치';
    const panes=draw?[['paint','붓과 색'],['paper',paperTab],['notes','작품 소개']]:[['paper',paperTab],['notes','작품 소개']];
    if(!panes.some(([key])=>key===studioPane))studioPane=panes[0][0];
    return `<header class="studio-bar"><div class="studio-title"><h1>나의 화실</h1><button class="original-chip" data-action="zoom" data-id="${a.id}" aria-label="${esc(a.title)} ${a.media?'영상 다시 보기':'원작 보기'}">${a.media?icon('play'):`<img src="${a.image}" alt="">`}<span>${a.media?'감상 영상 다시 보기':esc(a.title)}</span>${a.media?'':icon('zoom')}</button></div>
      <div class="studio-actions"><div class="mode-switch paired" role="group" aria-label="작품 만드는 방법"><button data-action="mode" data-mode="draw" aria-pressed="${draw}">${icon('pen')}직접 그리기</button><button data-action="mode" data-mode="upload" aria-pressed="${!draw}">${icon('photo')}종이 그림 넣기</button></div>${draw?`<button class="text-button focus-tools" data-action="focus-tools" aria-controls="studioDock" aria-expanded="false">${icon('brush')}도구 열기</button><button class="text-button focus-button" data-action="focus-studio" id="focusButton" aria-pressed="false">${icon('expand')}넓게 그리기</button>`:''}</div>
    </header>
    <div class="studio-layout" id="workbench">
      <section class="artboard" aria-label="나의 작품">${draw?`<div class="canvas-surround"><canvas class="draw-canvas" id="drawingCanvas" width="${paper.width}" height="${paper.height}" style="--paper-width:${paper.width};--paper-height:${paper.height}" aria-label="${a.media?'움직이는 조각 설계 도화지':'명화 스케치에 색칠하거나 자유롭게 그리는 도화지'}"></canvas></div>
        <div class="canvas-strip"><div class="history-tools" role="group" aria-label="그림 수정"><button class="icon-button" id="undoButton" data-action="undo" title="되돌리기" aria-label="되돌리기" disabled>${icon('undo')}</button><button class="icon-button" id="redoButton" data-action="redo" title="다시 하기" aria-label="다시 하기" disabled>${icon('redo')}</button><button class="icon-button" data-action="clear-canvas" title="색칠만 지우기" aria-label="색칠만 지우기">${icon('trash')}</button></div><span id="canvasStatus" aria-live="polite">스케치를 준비하고 있어요…</span></div>`:`<div class="upload-zone" id="uploadZone">${uploadHTML()}</div>`}</section>
      <aside class="studio-dock" id="studioDock" aria-label="화실 도구와 작품 소개"><nav class="dock-tabs" aria-label="화실 도구 선택">${panes.map(([key,label])=>`<button data-action="studio-pane" data-pane="${key}" aria-controls="pane-${key}" aria-pressed="${studioPane===key}">${label}</button>`).join('')}</nav>
        <div class="dock-content">${panes.map(([key,label])=>`<section id="pane-${key}" data-studio-panel="${key}" aria-label="${label}" ${studioPane===key?'':'hidden'}>${key==='paint'?paintControls(a):key==='paper'?paperControls(a,e):studioNotes(a,e)}</section>`).join('')}</div>
        <div class="studio-bottom"><button class="btn" data-action="export-art">${icon('download')}그림 저장</button><button class="btn primary" data-action="finish">${icon('check')}작품 완성</button></div>
      </aside>
    </div>`;
  }
  function showStudioPane(key){
    if(!$(`#pane-${key}`))return;
    studioPane=key;
    for(const panel of $$('[data-studio-panel]'))panel.hidden=panel.dataset.studioPanel!==key;
    for(const button of $$('[data-action="studio-pane"]'))button.setAttribute('aria-pressed',button.dataset.pane===key);
    $('.dock-content').scrollTop=0;
  }
  function setFocusTools(open){
    const b=$('[data-action="focus-tools"]');if(!b)return;
    document.body.classList.toggle('toolbox-open',open);
    b.setAttribute('aria-expanded',open);b.innerHTML=`${icon('brush')}${open?'도구 닫기':'도구 열기'}`;
  }
  function uploadHTML(){const src=imageCache.get(`${state.selected}-upload`);return `${src?`<img src="${src}" alt="내가 종이에 그린 작품"><button class="btn" data-action="upload-art">${icon('photo')}다른 사진으로 바꾸기</button>`:`${icon('photo')}<h2>종이에 그려도 좋아요.</h2><p>색연필, 크레파스, 물감 등으로 그린 뒤<br>완성한 그림을 사진으로 찍어 넣어 주세요.</p><button class="btn soft" data-action="upload-art">${icon('upload')}작품 사진 넣기</button><small class="muted">JPG · PNG · WEBP / 15MB까지</small>`}<input id="artFile" type="file" accept="image/jpeg,image/png,image/webp" hidden>`;}
  function requireAnswers(){const e=entry();const i=e.answers.findIndex(x=>!x.trim());if(i<0)return true;e.questionIndex=i;state.stage=2;render();const target=$(`#answer${i}`);target.closest('.question-card').classList.add('invalid');target.focus();toast(`${i+1}번째 질문에 나의 생각을 적어 주세요.`);return false;}
  async function go(stage){if(stage>1&&!art()){toast('마음에 드는 작품을 먼저 골라 주세요.');return;}if(stage>=3&&!requireAnswers())return;if(stage===4&&!entry().seenReport){stage=3;toast('완성된 감상 결과지를 먼저 읽어 보세요.');}if(stage===3)entry().seenReport=true;closeModal();state.stage=stage;render();window.scrollTo({top:0,behavior:'instant'});if(stage===4&&entry().mode==='upload'){await loadImageAsset(`${state.selected}-upload`);if($('#uploadZone'))$('#uploadZone').innerHTML=uploadHTML();}}

  document.addEventListener('input',ev=>{
    const el=ev.target;
    if(el.id==='artSearch'){query=el.value;galleryPage=0;refreshCards();return;}
    if(el.id==='customColor'){setColor(el.value);return;}
    if(el.id==='brushSize'){brushSize=Number(el.value);entry().brushSize=brushSize;$('#brushSizeValue').textContent=brushSize;configurePainter();persist();return;}
    if(el.id==='brushTransparency'){
      opacity=(100-Number(el.value))/100;entry().opacity=opacity;configurePainter();persist();return;
    }
    if(el.id==='sketchStrength'){entry().sketchStrength=Number(el.value)/100;$('#sketchStrengthValue').textContent=`${el.value}%`;compositeCache.delete(state.selected);painter?.configure({sketchStrength:entry().sketchStrength});painter?.render();persist();return;}
    const f=el.dataset.field;if(!f)return;
    if(['name','className','number'].includes(f)){state[f]=el.value;$$('.identity-preview').forEach(p=>p.textContent=identity());}
    else if(f==='answer'){entry().answers[Number(el.dataset.index)]=el.value;const i=Number(el.dataset.index);$(`#count${i}`).textContent=`${el.value.length} / 1000`;if(el.value.trim())el.closest('.question-card').classList.remove('invalid');$(`.question-tab[data-index="${i}"]`).dataset.answered=Boolean(el.value.trim());$('#questionProgress').textContent=`${entry().answers.filter(t=>t.trim()).length} / 5 기록했어요`;}
    else if(f==='plan'){entry().plans[Number(el.dataset.index)]=el.value;}
    else if(['ownTitle','explanation'].includes(f)){entry()[f]=el.value;}
    persist();
  });
  document.addEventListener('click',async ev=>{
    const b=ev.target.closest('[data-action]');if(!b||b.disabled)return;
    const act=b.dataset.action;
    try{
      switch(act){
        case 'go':await go(Number(b.dataset.stage));break;
        case 'select':{
          state.selected=b.dataset.id;entry();persist();
          for(const card of $$('.art-card')){
            const selected=card.dataset.card===state.selected;
            card.classList.toggle('selected',selected);
            $('.art-select',card).setAttribute('aria-pressed',selected);
            $('.selected-badge',card).hidden=!selected;
          }
          $('#selectionRoot').innerHTML=selectionBar();break;
        }
        case 'gallery-page':galleryPage+=Number(b.dataset.dir);refreshCards();break;
        case 'question':showQuestion(Number(b.dataset.index),true);break;
        case 'art-story':{const a=artworkById.get(b.dataset.id)||art();openModal(esc(a.title),`<p>${esc(a.facts)}</p>${sourceDetails(a)}`);break;}
        case 'studio-pane':showStudioPane(b.dataset.pane);break;
        case 'filter':filter=b.dataset.filter;galleryPage=0;refreshCards();break;
        case 'reset-search':filter='전체';query='';galleryPage=0;$('#artSearch').value='';refreshCards();break;
        case 'design-zoom':{
          const a=artworkById.get(b.dataset.id);
          if(a?.media)openImageZoom(a,'창작 설계 예시 · '+a.media.study);
          break;
        }
        case 'zoom':openZoom(b.dataset.id);break;
        case 'zoom-toggle':$('.zoom-area').classList.toggle('zoomed');b.innerHTML=$('.zoom-area').classList.contains('zoomed')?`${icon('minus')}전체 보기`:`${icon('plus')}2배로 자세히`;break;
        case 'close-modal':closeModal();break;
        case 'guide':openGuide();break;
        case 'sources':openSources();break;
        case 'workspace':openWorkspace();break;
        case 'resume-previous':{
          const id = b.dataset.id;
          if(artworkById.has(id) && !activeIds.has(id) && state.entries[id]){
            state.selected=id;
            await go(2);
          }
          break;
        }
        case 'previous-work':await openPreviousWork();break;
        case 'previous-image':await savePreviousImage(b.dataset.kind);break;
        case 'feeling':{const f=b.dataset.feeling,e=entry();e.feelings=e.feelings.includes(f)?e.feelings.filter(x=>x!==f):[...e.feelings,f];b.classList.toggle('active',e.feelings.includes(f));b.setAttribute('aria-pressed',e.feelings.includes(f));persist();break;}
        case 'export-report':await exportReport(false,b);break;
        case 'print-report':printReport(false);break;
        case 'export-final':await exportReport(true,b);break;
        case 'print-final':printReport(true);break;
        case 'mode':if(entry().mode!==b.dataset.mode){entry().mode=b.dataset.mode;studioPane=entry().mode==='draw'?'paint':'paper';persist();const scroll=window.scrollY;render();window.scrollTo(0,scroll);if(entry().mode==='upload'){await loadImageAsset(`${state.selected}-upload`);if($('#uploadZone'))$('#uploadZone').innerHTML=uploadHTML();}}break;
        case 'tool':tool=b.dataset.tool;configurePainter();refreshBrushControls();break;
        case 'compare-brushes':openBrushComparison();break;
        case 'medium':medium=b.dataset.medium;tool='brush';entry().medium=medium;brushSize=entry().brushSize=ArtPainter.MEDIA[medium].size;configurePainter();refreshBrushControls();persist();break;
        case 'paper':await changePaper(b.dataset.paper);break;
        case 'sketch-detail':entry().sketchDetail=b.dataset.detail;await changePaper('sketch');break;
        case 'export-sketch':await exportSketch(b);break;
        case 'color':setColor(b.dataset.color);break;
        case 'undo':await travelHistory(-1);break;
        case 'redo':await travelHistory(1);break;
        case 'clear-canvas':confirmDialog('색칠한 내용을 모두 지울까요?','밑그림은 남아 있어요. 지운 직후에는 되돌리기로 복구할 수 있어요.',()=>painter?.clear(),'색칠만 지우기');break;
        case 'focus-studio':{
          const on=document.body.classList.toggle('studio-focused');
          setFocusTools(false);b.setAttribute('aria-pressed',on);
          b.innerHTML=`${icon('expand')}${on?'기본 화면으로':'넓게 그리기'}`;break;
        }
        case 'focus-tools':setFocusTools(!document.body.classList.contains('toolbox-open'));break;
        case 'upload-art':$('#artFile').click();break;
        case 'export-art':await exportArt();break;
        case 'finish':await finish();break;
        case 'export-work':await backupWork(b);break;
        case 'import-work':$('#workFile').click();break;
        case 'clear-work':confirmDialog('이 기기의 작업을 지울까요?','모든 작품의 감상 글과 그림이 지워져요. 필요한 작업 파일과 결과지를 먼저 저장해 주세요.',async()=>{await clearStoredWork();state=fresh();filter='전체';query='';galleryPage=0;studioPane='paint';imageCache.clear();compositeCache.clear();persist();closeModal();render();toast('새로운 미술관을 시작해요.');},'작업 모두 지우기');break;
      }
    }catch(err){console.error(err);toast('작업을 마치지 못했어요. 다시 시도해 주세요.',4500);b.classList.remove('busy');}
  });
  document.addEventListener('change',async ev=>{
    if(ev.target.id==='artFile'&&ev.target.files?.[0]){await importArt(ev.target.files[0]);}
    if(ev.target.id==='workFile'&&ev.target.files?.[0]){await importWork(ev.target.files[0]);}
  });
  document.addEventListener('keydown',ev=>{
    if(ev.key==='Escape'){if($('#modalRoot').children.length)closeModal();else if(document.body.classList.contains('toolbox-open'))setFocusTools(false);else if(document.body.classList.contains('studio-focused'))$('#focusButton').click();}
    if((ev.key==='Enter'||ev.key===' ')&&ev.target.matches('img[data-action]')){ev.preventDefault();ev.target.click();}
    if(ev.key==='Tab'&&$('#modalRoot').children.length){const items=$$('button:not(:disabled),a[href],input:not([hidden]),textarea,select,[tabindex="0"]',$('#modalRoot')).filter(el=>el.getClientRects().length);const first=items[0],last=items.at(-1);if(ev.shiftKey&&document.activeElement===first){ev.preventDefault();last?.focus();}else if(!ev.shiftKey&&document.activeElement===last){ev.preventDefault();first?.focus();}}
    if((ev.ctrlKey||ev.metaKey)&&state.stage===4&&entry().mode==='draw'&&!['INPUT','TEXTAREA'].includes(ev.target.tagName)&&!$('#modalRoot').children.length){if(ev.key.toLowerCase()==='z'){ev.preventDefault();travelHistory(ev.shiftKey?1:-1);}if(ev.key.toLowerCase()==='y'){ev.preventDefault();travelHistory(1);}}
  });
  window.addEventListener('resize',()=>{
    if(!$('#galleryGrid'))return;
    const {capacity}=galleryCounts();
    if(capacity===galleryCapacity)return;
    galleryPage=Math.floor(galleryPage*galleryCapacity/capacity);
    refreshCards();
  });

  // Drawing, image storage, exports, and dialogs are defined below.
  function db(){
    if(dbPromise)return dbPromise;
    dbPromise=new Promise((resolve,reject)=>{
      if(!window.indexedDB){reject(new Error('IndexedDB unavailable'));return;}
      const request=indexedDB.open('little-art-museum-images',1);
      request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('images'))request.result.createObjectStore('images');};
      request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);request.onblocked=()=>reject(new Error('Database blocked'));
    });return dbPromise;
  }
  function imageStorageWarning(){lastSaveError=true;const label=$('#saveIndicator');if(label)label.textContent='작업 파일 저장이 필요해요';if(!storageWarned){storageWarned=true;toast('그림을 이 기기에 저장하지 못했어요. 내 작업에서 작업 파일을 저장해 주세요.',7000);}}
  function storeImage(key,data){imageCache.set(key,data);saveChain=saveChain.catch(()=>{}).then(async()=>{const database=await db();await new Promise((resolve,reject)=>{const tx=database.transaction('images','readwrite');tx.objectStore('images').put(data,key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});lastSaveError=false;}).catch(imageStorageWarning);return saveChain;}
  async function loadImageAsset(key){if(imageCache.has(key))return imageCache.get(key);try{const database=await db();const value=await new Promise((resolve,reject)=>{const req=database.transaction('images').objectStore('images').get(key);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});if(value)imageCache.set(key,value);return value||null;}catch{return null;}}
  async function allImageAssets(){try{await saveChain;const database=await db();const data=await new Promise((resolve,reject)=>{const store=database.transaction('images').objectStore('images');const items={};const req=store.openCursor();req.onsuccess=()=>{const cursor=req.result;if(cursor){items[cursor.key]=cursor.value;cursor.continue();}else resolve(items);};req.onerror=()=>reject(req.error);});for(const [k,v]of imageCache)data[k]=v;return data;}catch{return Object.fromEntries(imageCache);}}
  async function clearStoredWork(){await saveChain;try{const database=await db();await new Promise((resolve,reject)=>{const tx=database.transaction('images','readwrite');tx.objectStore('images').clear();tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}catch{}localStorage.removeItem(KEY);}
  function loadImage(src){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('이미지를 불러오지 못했어요.'));img.src=src;});}
  async function initCanvas(){
    const id=state.selected,stamp=renderId,el=$('#drawingCanvas');if(!el)return;
    canvas=el;drawingId=id;canvasBusy=true;const e=entry();
    const instance=new ArtPainter(el,{source:art().image,tool,medium:e.medium,color,size:e.brushSize,opacity:e.opacity,paperMode:e.paperMode,sketchStrength:e.sketchStrength,detail:e.sketchDetail});painter=instance;
    try{
      const data=await loadImageAsset(`${id}-draw`);if(stamp!==renderId)return;
      await Promise.all([instance.loadPaint(data),instance.setPaper(art().image,e.paperMode,e.sketchStrength,e.sketchDetail)]);
      if(stamp!==renderId||painter!==instance)return;
      history=[instance.getPaint()];historyIndex=0;instance.ready=true;canvasBusy=false;
      instance.onChange=(url,hasPixels)=>{if(painter===instance&&state.selected===id)pushHistory(url,hasPixels);};
      compositeCache.set(id,instance.getComposite());updateHistoryButtons();updateCanvasStatus();
    }catch(error){if(stamp!==renderId)return;canvasBusy=false;instance.ready=true;instance.configure({paperMode:'blank'});instance.render();toast('스케치를 불러오지 못했어요. 빈 도화지에서 계속 그릴 수 있어요.');console.error(error);updateHistoryButtons();}
  }
  function updateBrushPreview(){
    const sample=$('#brushSample');
    if(!sample)return;
    const transparency=Math.round((1-opacity)*100);
    const control=$('#brushTransparency');
    control.disabled=tool==='eraser';
    control.value=transparency;
    control.setAttribute('aria-valuetext',`${transparency}% 투명`);
    $('#transparencyValue').textContent=`${transparency}%`;
    sample.closest('.brush-sample-row').hidden=tool!=='brush';
    if(tool!=='brush')return;
    // Opacity acts on a whole stroke, so fading this rendered swatch matches the canvas.
    sample.style.opacity=opacity;
    const key=`${medium}/${color}/${brushSize}`;
    if(sample.dataset.brush!==key){
      ArtPainter.drawSample(sample,{medium,color,size:brushSize});
      sample.dataset.brush=key;
    }
  }
  function openBrushComparison(){
    const materials=['pencil','pastel','oil','watercolor','acrylic'];
    const rows=materials.map(key=>{
      const material=ArtPainter.MEDIA[key];
      return `<div class="comparison-row"><div><strong>${material.label}</strong><span>${material.hint.split(' · ')[0]}</span></div><canvas width="540" height="94" data-compare-medium="${key}" aria-label="${material.label} 붓자국"></canvas></div>`;
    }).join('');
    openModal('붓자국 비교',`<p class="comparison-intro">고른 색과 굵기로 다섯 재료를 칠했어요. 투명도는 모두 0%예요.</p><div class="comparison-sheet">${rows}</div>`,'','brush-comparison');
    for(const swatch of $$('[data-compare-medium]')){
      ArtPainter.drawSample(swatch,{medium:swatch.dataset.compareMedium,color,size:brushSize});
    }
  }
  function configurePainter(){
    painter?.configure({tool,medium,color,size:brushSize,opacity});
    updateBrushPreview();
    updateCanvasStatus();
  }
  function refreshBrushControls(){
    $$('[data-action="medium"]').forEach(b=>{b.classList.toggle('active',b.dataset.medium===medium);b.setAttribute('aria-pressed',b.dataset.medium===medium);});
    $$('[data-action="tool"]').forEach(b=>{b.classList.toggle('active',b.dataset.tool===tool);b.setAttribute('aria-pressed',b.dataset.tool===tool);});
    if($('#brushSize'))$('#brushSize').value=brushSize;if($('#brushSizeValue'))$('#brushSizeValue').textContent=brushSize;
  }
  async function changePaper(mode){
    if(!painter||canvasBusy)return;const e=entry(),instance=painter,id=state.selected;e.paperMode=mode;persist();compositeCache.delete(id);
    $$('[data-action="paper"]').forEach(b=>{b.classList.toggle('active',b.dataset.paper===mode);b.setAttribute('aria-pressed',b.dataset.paper===mode);});
    $$('[data-action="sketch-detail"]').forEach(b=>{b.classList.toggle('active',b.dataset.detail===e.sketchDetail);b.setAttribute('aria-pressed',b.dataset.detail===e.sketchDetail);});
    $('#sketchOptions')?.classList.toggle('hidden',mode==='blank');canvasBusy=true;painter.locked=true;updateHistoryButtons();
    try{await instance.setPaper(art().image,mode,e.sketchStrength,e.sketchDetail);if(painter===instance&&state.selected===id)compositeCache.set(id,instance.getComposite());}finally{if(painter===instance){canvasBusy=false;instance.locked=false;updateHistoryButtons();updateCanvasStatus();}}
  }
  function pushHistory(url,hasPixels){
    if(!painter||history[historyIndex]===url)return;history=history.slice(0,historyIndex+1);history.push(url);if(history.length>22)history.shift();historyIndex=history.length-1;
    const e=state.entries[drawingId];if(e)e.hasDrawing=hasPixels;persist();storeImage(`${drawingId}-draw`,url);compositeCache.set(drawingId,painter.getComposite());updateHistoryButtons();updateCanvasStatus();
  }
  function updateHistoryButtons(){if($('#undoButton'))$('#undoButton').disabled=historyIndex<=0||canvasBusy;if($('#redoButton'))$('#redoButton').disabled=historyIndex>=history.length-1||canvasBusy;}
  function updateCanvasStatus(){
    const label=$('#canvasStatus');if(!label)return;
    if(lastSaveError)label.textContent='내 작업에서 파일로 저장해 주세요';
    else if(canvasBusy)label.textContent='스케치를 준비하고 있어요…';
    else if(tool!=='eraser' && opacity===0)label.textContent='선이 보이려면 투명도를 100% 아래로 낮춰요';
    else label.textContent=entry()?.hasDrawing?'그림도 이 기기에 저장돼요':entry()?.paperMode==='sketch'?(art()?.media?'움직일 부분과 방향을 그려요':'스케치에 나만의 색을 더해요'):'나의 첫 선을 그려 보세요';
  }
  async function travelHistory(direction){
    if(!painter||canvasBusy||painter.active)return;const idx=historyIndex+direction;if(idx<0||idx>=history.length)return;canvasBusy=true;painter.locked=true;updateHistoryButtons();
    const instance=painter,id=drawingId;
    try{await instance.loadPaint(history[idx]);if(instance!==painter||id!==drawingId)return;historyIndex=idx;state.entries[id].hasDrawing=instance.hasPixels();persist();storeImage(`${id}-draw`,history[idx]);compositeCache.set(id,instance.getComposite());}
    finally{canvasBusy=false;if(painter===instance)instance.locked=false;updateHistoryButtons();updateCanvasStatus();}
  }
  function setColor(value){color=value;configurePainter();$$('.swatch').forEach(s=>{s.classList.toggle('active',s.dataset.color===color);s.setAttribute('aria-pressed',s.dataset.color===color);});if($('#customColor'))$('#customColor').value=color;}
  async function drawingOutput(id=state.selected,e=state.entries[id]){
    if(id===drawingId&&painter?.ready&&$('#drawingCanvas')===painter.canvas){const value=painter.getComposite();compositeCache.set(id,value);return value;}
    if(compositeCache.has(id))return compositeCache.get(id);
    const a=artworkById.get(id),paintSrc=await loadImageAsset(`${id}-draw`);const c=await ArtPainter.compose(a.image,paintSrc,{paperMode:e.paperMode,sketchStrength:e.sketchStrength,detail:e.sketchDetail});const value=c.toDataURL('image/png');compositeCache.set(id,value);return value;
  }
  async function exportSketch(button) {
    const a=art(), detail=entry().sketchDetail;
    button?.classList.add('busy');
    try {
      const sheet=await ArtPainter.template(a.image,detail);
      const credited=await withArtworkCredit(sheet,a,a.media?'수업용 창작 설계 도안':'원작의 윤곽선을 추출한 스케치',true);
      download(await canvasBlob(credited),a.media?safeFilename(a.media.study)+'_설계도안.png':safeFilename(a.title)+'_스케치.png');
      toast(a.media?'종이에서도 사용할 수 있는 조각 설계 도안을 저장해요.':'종이에서도 사용할 수 있는 스케치를 저장해요.');
    } finally { button?.classList.remove('busy'); }
  }
  async function importArt(file){
    if(file.size>15*1024*1024){toast('15MB보다 작은 사진을 골라 주세요.');return;}
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)){toast('JPG, PNG, WEBP 사진을 골라 주세요.');return;}
    const id=state.selected,url=URL.createObjectURL(file);
    try{const img=await loadImage(url);const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));const c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*scale);c.height=Math.round(img.naturalHeight*scale);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);const data=c.toDataURL('image/jpeg',.9);await storeImage(`${id}-upload`,data);state.entries[id].hasUpload=true;persist();if(state.selected===id&&$('#uploadZone'))$('#uploadZone').innerHTML=uploadHTML();toast('종이에 그린 작품을 넣었어요.');}catch{toast('사진을 열 수 없어요. 다른 사진으로 시도해 주세요.');}finally{URL.revokeObjectURL(url);}
  }
  async function activeImage(){const e=entry();if(e.mode==='draw')return e.hasDrawing?await drawingOutput():null;return e.hasUpload?await loadImageAsset(`${state.selected}-upload`):null;}
  function safeFilename(value){return String(value||'나의작품').replace(/[\\/:*?"<>|\x00-\x1f]/g,'').slice(0,60)||'나의작품';}
  function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
  function canvasBlob(c){return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error('이미지 만들기에 실패했어요.')),'image/png'));}
  async function exportArt() {
    const a=art(), e=entry(), title=safeFilename(e.ownTitle), name=safeFilename(state.name||'나의미술관');
    const isSketch=e.mode==='draw' && e.paperMode==='sketch';
    const src=await activeImage();
    if(!src) {
      toast(e.mode==='draw'?'도화지에 나만의 그림을 먼저 그려 주세요.':'종이에 그린 그림의 사진을 먼저 넣어 주세요.');
      return;
    }
    const img=await loadImage(src), c=document.createElement('canvas');
    c.width=img.naturalWidth;c.height=img.naturalHeight;
    const x=c.getContext('2d');x.fillStyle='white';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0);
    const output=isSketch?await withArtworkCredit(c,a,a.media?'학생이 설계 도안에 그린 작품':'원작의 윤곽선 위에 학생이 그린 작품',true):c;
    download(await canvasBlob(output),title+'_'+name+'.png');
    toast('그림 저장을 시작했어요. 다운로드를 확인해 주세요.');
  }
  function wrapLines(context,value,maxWidth){const output=[];for(const para of String(value||'').split('\n')){if(!para){output.push('');continue;}let line='';for(const ch of para){if(line&&context.measureText(line+ch).width>maxWidth){output.push(line);line=ch;}else line+=ch;}output.push(line);}return output.length?output:[''];}
  function drawContained(context,img,x,y,w,h){const s=Math.min(w/img.naturalWidth,h/img.naturalHeight);const iw=img.naturalWidth*s,ih=img.naturalHeight*s;context.drawImage(img,x+(w-iw)/2,y+(h-ih)/2,iw,ih);}
  async function makeReportCanvas(includeOwn){
    const a={...art()},e=JSON.parse(JSON.stringify(entry())),ident=identity(),own=includeOwn?(e.mode==='draw'?await drawingOutput(a.id,e):await loadImageAsset(`${a.id}-upload`)):null;
    await document.fonts.ready;const original=await loadImage(a.media?.qr || a.image),ownImg=own?await loadImage(own):null;
    const measure=document.createElement('canvas').getContext('2d');measure.font='29px Gowun, sans-serif';
    const blockSpecs=questionsFor(a).map((q,i)=>({label:`0${i+1}. ${q.title}`,value:e.answers[i]}));
    if(includeOwn)blockSpecs.push({section:true,label:'나만의 그림으로 다시 표현해요'}, {image:true}, {label:'나의 작품 제목',value:e.ownTitle},...['원작에서 남기고 싶은 특징','새롭게 바꾼 부분','내 그림에 담고 싶은 이야기'].map((label,i)=>({label,value:e.plans[i]||'기록하지 않았어요.'})),{label:'내 작품을 소개해요',value:e.explanation});
    const blocks=blockSpecs.map(b=>{if(b.section)return{...b,height:120};if(b.image)return{...b,height:840};measure.font='bold 28px Gowun, sans-serif';const labels=wrapLines(measure,b.label,1220);measure.font='29px Gowun, sans-serif';const lines=wrapLines(measure,b.value,1200);return{...b,labels,lines,height:labels.length*40+lines.length*44+55};});
    const height=640+blocks.reduce((sum,b)=>sum+b.height,0);
    const c=document.createElement('canvas');c.width=1400;c.height=height;const x=c.getContext('2d');x.fillStyle='#fffefb';x.fillRect(0,0,1400,height);x.textBaseline='top';
    x.fillStyle='#856575';x.font='16px sans-serif';x.fillText('MY LITTLE ART MUSEUM',90,62);
    x.font='45px MuseumSerif, Gowun, sans-serif';x.fillStyle='#4d354a';x.fillText(reportHeading(a,includeOwn),90,108);
    x.font='24px Gowun, sans-serif';x.fillStyle='#796971';x.fillText(ident,90,184,1220);
    x.strokeStyle='#a68593';x.lineWidth=2;x.beginPath();x.moveTo(90,235);x.lineTo(1310,235);x.stroke();
    x.fillStyle='#f1e7e3';x.fillRect(90,270,1220,310);
    if(a.media){
      x.save();x.imageSmoothingEnabled=false;x.drawImage(original,292,286,222,222);x.restore();
      x.fillStyle='#584b55';x.font='22px Gowun, sans-serif';x.textAlign='center';x.fillText('교과서 감상 영상 QR',403,529);x.textAlign='left';
    }else drawContained(x,original,115,285,580,280);
    x.fillStyle='#75626c';x.font='23px Gowun, sans-serif';x.fillText(a.media?'내가 고른 조각':'내가 고른 명화',750,310);
    x.fillStyle='#4d3948';x.font='bold 31px Gowun, sans-serif';let ay=355;for(const l of wrapLines(x,a.title,510)){x.fillText(l,750,ay);ay+=43;}
    x.font='25px Gowun, sans-serif';x.fillStyle='#735d69';x.fillText(a.artist,750,ay+14);x.fillText(a.year+' · '+a.medium,750,ay+57,510);
    let y=625;
    for(const b of blocks){
      if(b.section){x.fillStyle='#705267';x.fillRect(90,y+23,7,45);x.font='bold 34px Gowun, sans-serif';x.fillText(b.label,115,y+25);y+=b.height;continue;}
      if(b.image){x.fillStyle='white';x.fillRect(90,y,1220,795);if(ownImg)drawContained(x,ownImg,100,y+10,1200,775);y+=b.height;continue;}
      x.fillStyle='#67475e';x.font='bold 28px Gowun, sans-serif';for(const l of b.labels){x.fillText(l,90,y);y+=40;}
      y+=10;x.fillStyle='#383239';x.font='29px Gowun, sans-serif';for(const l of b.lines){x.fillText(l,100,y);y+=44;}
      y+=20;x.strokeStyle='#e4d7d4';x.lineWidth=1;x.beginPath();x.moveTo(90,y);x.lineTo(1310,y);x.stroke();y+=25;
    }
    const traced=includeOwn && e.mode==='draw' && e.paperMode==='sketch';
    return withArtworkCredit(c,a,a.media?'영상으로 감상한 작품':traced?'감상한 원작과 학생 그림의 밑그림':'감상한 원작',traced);
  }
  async function exportReport(includeOwn,button){
    const isSculpture=Boolean(art()?.media);
    if(includeOwn&&!await activeImage()){toast('나의 작품을 먼저 완성해 주세요.');return;}
    button?.classList.add('busy');try{const c=await makeReportCanvas(includeOwn);download(await canvasBlob(c),`${isSculpture?(includeOwn?'조각감상과재해석':'조각감상기록'):(includeOwn?'명화감상과재해석':'명화감상기록')}_${safeFilename(state.name||'나의미술관')}.png`);toast('결과지 저장을 시작했어요. 다운로드를 확인해 주세요.');}finally{button?.classList.remove('busy');}
  }
  async function printReport(includeOwn){if(includeOwn)await activeImage();$('#printArea').innerHTML=paperHTML(includeOwn);await document.fonts.ready;await Promise.all($$('img',$('#printArea')).map(img=>img.decode().catch(()=>{})));window.print();}
  async function backupWork(button){button?.classList.add('busy');try{const images=await allImageAssets();const payload={app:'little-art-museum',version:1,savedAt:new Date().toISOString(),state,images};download(new Blob([JSON.stringify(payload)],{type:'application/json'}),`나의작은미술관_작업_${safeFilename(state.name||'내기록')}.json`);toast('작업 파일 저장을 시작했어요. 이 파일로 이어 할 수 있어요.',5000);}finally{button?.classList.remove('busy');}}
  async function importWork(file){
    if(file.size>40*1024*1024){toast('40MB보다 작은 작업 파일을 골라 주세요.');return;}
    let parsed;
    try{parsed=JSON.parse(await file.text());if(parsed.app!=='little-art-museum'||parsed.version!==1||parsed.state?.version!==1)throw Error('format');
      for(const [key,value]of Object.entries(parsed.images||{})){if(!savedImageKeys.has(key)||typeof value!=='string'||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value)||value.length>10*1024*1024)throw Error('image');await loadImage(value);}
    }catch{toast('이 앱에서 저장한 올바른 작업 파일을 골라 주세요.',5000);return;}
    confirmDialog('저장한 작업을 불러올까요?','이 기기의 현재 기록은 불러온 작업으로 바뀌어요. 필요한 기록은 작업 파일로 먼저 저장해 주세요.',async()=>{
      await clearStoredWork();imageCache.clear();compositeCache.clear();state=normalizeState(parsed.state);for(const [k,v]of Object.entries(parsed.images||{}))await storeImage(k,v);persist();closeModal();render();if(state.stage===4&&entry().mode==='upload'&&$('#uploadZone'))$('#uploadZone').innerHTML=uploadHTML();toast('감상 기록과 그림을 불러왔어요.');
    },'불러오기');
  }
  function openModal(title,body,footer='',classes=''){
    lastFocus=document.activeElement;$('#modalRoot').innerHTML=`<div class="modal-backdrop"><section class="modal ${classes}" role="dialog" aria-modal="true" aria-labelledby="modalTitle"><header class="modal-header"><h2 id="modalTitle">${title}</h2><button class="icon-button" data-action="close-modal" aria-label="닫기">${icon('close')}</button></header><div class="modal-body">${body}</div>${footer?`<footer class="modal-footer">${footer}</footer>`:''}</section></div>`;
    document.body.style.overflow='hidden';$('.modal-header button').focus();
  }
  function closeModal(){if(!$('#modalRoot').children.length)return;$('#modalRoot').innerHTML='';document.body.style.overflow='';if(lastFocus?.isConnected)lastFocus.focus();}
  function confirmDialog(title,message,callback,confirmText='확인'){
    openModal(title,`<p>${esc(message)}</p>`,`<button class="btn" data-action="close-modal">취소</button><button class="btn primary" id="confirmAction">${confirmText}</button>`);
    $('#confirmAction').addEventListener('click',async()=>{closeModal();try{await callback();}catch(err){console.error(err);toast('작업을 마치지 못했어요. 다시 시도해 주세요.');}},{once:true});
  }
  function openZoom(id) {
    const a=artworkById.get(id);
    if(!a)return;
    if(a.media){openModal(esc(a.title),filmPanel(a), '', 'wide');return;}
    openImageZoom(a,a.title);
  }
  function openImageZoom(a,title) {openModal(esc(title),`<div class="zoom-area"><img src="${a.image}" alt="${esc(title)}"></div><div class="zoom-controls"><span>확대한 그림은 손가락으로 밀어 살펴보세요.</span><button class="btn small" data-action="zoom-toggle">${icon('plus')}2배로 자세히</button><button class="btn small" data-action="art-story" data-id="${a.id}">작품 출처</button></div>`,'','wide image-modal');}
  function openGuide(){openModal('작품과 만나는 오늘의 수업',`<p>그림이나 조각 한 점을 골라 생각을 기록하고, 나만의 작품으로 표현해요. 움직이는 조각은 공식 영상을 본 뒤 미술관 탭으로 돌아와요.</p><div class="guide-grid"><div class="guide-box"><h3>1차시 · 명화와 친해지기</h3><p>명화 탐색 5분<br>말없이 바라보기 2분<br>질문에 답하며 감상하기 23분<br>결과지 읽기·짝과 나누기 10분</p></div><div class="guide-box"><h3>2차시 · 내가 다시 그리는 명화</h3><p>재해석 계획 세우기 5분<br>태블릿 또는 종이에 그리기 25분<br>작품 제목과 소개 쓰기 5분<br>친구 작품 감상하기 5분</p></div></div><h3>감상할 때 이런 말을 나누어요</h3><p>“나는 무엇을 발견했나요?”<br>“그림의 어떤 부분 때문에 그렇게 생각했나요?”<br>“친구는 나와 어떻게 다르게 보았나요?”</p><h3>재해석은 이렇게 시작할 수 있어요</h3><p>색이나 시간을 바꾸기 · 우리 동네로 장소 옮기기 · 내가 주인공 되기 · 다른 감정 담기 · 원작의 선과 모양으로 내 이야기 그리기</p><h3>선생님을 위한 관찰 기준</h3><p>① 그림 속 구체적인 특징을 찾아 말하는가?<br>② 자신의 느낌을 그림 속 근거와 연결하는가?<br>③ 원작의 특징과 자신의 생각을 연결해 새롭게 표현하는가?</p><h3>기록을 간직하는 방법</h3><p>글과 그림은 같은 기기·같은 브라우저에서 이어 할 수 있어요. 다른 기기로 옮기거나 브라우저 데이터를 지우기 전에는 ‘내 작업 → 작업 파일 저장’을 이용하세요. 감상 결과지와 완성 작품은 PNG 또는 인쇄 메뉴에서 PDF로 저장할 수 있어요.</p>`);}
  function sourceAnchor(url,label) {
    return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
  }
  function workCredit(a) {
    if(a.media)return a.artist+' 〈'+a.title+'〉 ('+a.year+')';
    const r=a.rights;
    return [a.artist+' 〈'+a.title+'〉 ('+a.year+')', r.provider, r.photographer && '사진 '+r.photographer, r.license].filter(Boolean).join(' · ');
  }
  function sourceDetails(a) {
    const r=a.rights;
    if(a.media)return `<div class="art-credit"><p>${esc(r.permission)}</p><p>창작 설계 도안 · ${esc(a.media.study)}</p>
      <div class="credit-links">${sourceAnchor(a.media.video,'동아출판 감상 영상')}${sourceAnchor(a.media.alternate,'그랑 팔레 감상 영상')}${sourceAnchor(r.page,'파리시 작품 해설')}${sourceAnchor(r.terms,'작가재단 이용 안내')}</div></div>`;
    return `<div class="art-credit"><p>${esc(r.provider)}${r.photographer?' · 사진 '+esc(r.photographer):''}</p>
      <p><strong>${esc(r.license)}</strong> · ${esc(r.permission)}</p>
      <div class="credit-links">${sourceAnchor(r.page,'작품 원본 ↗')}${sourceAnchor(r.terms,'이용 조건 ↗')}${r.mirror?sourceAnchor(r.mirror,'보존 사본 ↗'):''}</div></div>`;
  }
  function paperCredit(a,traced) {
    const r=a.rights;
    if(a.media)return `<footer class="paper-footer"><strong>조각 감상 자료</strong><br>${esc(workCredit(a))}<br>${esc(a.media.provider)}
      ${traced?'<br>'+esc(r.edit):''}<div class="credit-links">${sourceAnchor(a.media.video,'교과서 감상 영상')}${sourceAnchor(r.page,'파리시 작품 해설')}</div>
      <div class="print-credit-url">${sourceAnchor(a.media.video,a.media.video)}<br>${sourceAnchor(r.page,r.page)}</div></footer>`;
    return `<footer class="paper-footer"><strong>원작 이미지</strong><br>${esc(workCredit(a))}
      <br>${esc(r.edit)}${traced?' · 원작에서 윤곽선을 추출해 밑그림으로 사용':''}
      <div class="credit-links">${sourceAnchor(r.page,'작품 원본 ↗')}${sourceAnchor(r.terms,'이용 조건 ↗')}</div>
      <div class="print-credit-url">${sourceAnchor(r.page,r.page)}<br>${sourceAnchor(r.terms,r.terms)}</div></footer>`;
  }
  async function withArtworkCredit(canvas,a,usage,usesStudy=false) {
    await document.fonts.ready;
    const r=a.rights, out=document.createElement('canvas');
    const measure=out.getContext('2d'), fontSize=Math.max(16,Math.round(canvas.width/67));
    const padding=Math.round(fontSize*1.6), lineHeight=Math.ceil(fontSize*1.45);
    const font=fontSize+'px Gowun, sans-serif';
    measure.font=font;
    const credits=a.media
      ? [usage+' · '+workCredit(a),'감상 영상 · '+a.media.provider+'  '+a.media.video,'파리시 작품 해설  '+r.page,...(usesStudy?[r.edit]:[])]
      : [usage+' · '+workCredit(a),r.edit,'작품 원본  '+r.page,'이용 조건  '+r.terms];
    const lines=credits.flatMap(value=>wrapLines(measure,value,canvas.width-padding*2));
    out.width=canvas.width;out.height=canvas.height+padding*2+lines.length*lineHeight;
    const ctx=out.getContext('2d');
    ctx.drawImage(canvas,0,0);ctx.fillStyle='#fffdf9';ctx.fillRect(0,canvas.height,out.width,out.height-canvas.height);
    ctx.fillStyle='#d9cbd0';ctx.fillRect(padding,canvas.height,out.width-2*padding,1);
    ctx.fillStyle='#53444d';ctx.font=font;ctx.textBaseline='top';
    lines.forEach((line,i)=>ctx.fillText(line,padding,canvas.height+padding+i*lineHeight));
    return out;
  }
  function openSources() {
    const selected=activeIds.has(state.selected) ? art() : null;
    const works=selected?[selected,...ARTWORKS.filter(a=>a.id!==selected.id)]:ARTWORKS;
    const cards=works.map(a=>`<article class="source-item"><img src="${a.media?.qr||a.image}" alt="${a.media?'교과서 영상 QR 코드':''}">
      <div><h3>${esc(a.title)}</h3><p>${esc(a.artist)} · ${esc(a.year)}</p>${sourceDetails(a)}</div></article>`).join('');
    openModal('작품과 이미지 출처',`<p>회화는 원작 이미지의 제공처와 이용 조건을, 움직이는 조각은 공식 감상 영상과 수업용 도안의 출처를 확인할 수 있어요.</p>
      <div class="source-list">${cards}</div><h3>글꼴</h3><p>고운돋움 · Noto Serif CJK KR · SIL Open Font License 1.1</p>`,'','wide');
  }
  async function openPreviousWork() {
    const old=PREVIOUS_ARTWORK, e=state.entries[old.id];
    if(!e)return;
    const recordRows=[...QUESTIONS.map((q,i)=>[q.title,e.answers[i]]),['선택한 느낌',e.feelings.join(', ')],
      ...['원작에서 남기고 싶은 특징','새롭게 바꾼 부분','내 그림에 담고 싶은 이야기'].map((label,i)=>[label,e.plans[i]]),
      ['나의 작품 제목',e.ownTitle],['내 작품을 소개해요',e.explanation]].filter(([,value])=>value);
    const pictures=await Promise.all(['draw','upload'].map(async kind => {
      const src=await loadImageAsset(old.id+'-'+kind);
      if(!src)return '';
      const label=kind==='draw'?'내가 칠한 부분':'내가 올린 사진';
      return `<figure class="previous-image"><img src="${esc(src)}" alt="${label}"><figcaption><button class="btn small" data-action="previous-image" data-kind="${kind}">${label} 저장</button></figcaption></figure>`;
    }));
    openModal('이전 작품 기록',`<h3>${esc(old.artist)} 〈${esc(old.title)}〉</h3><p>${esc(identity())}</p>
      ${recordRows.map(([label,value])=>`<section class="paper-answer"><h3>${esc(label)}</h3><p>${esc(value)}</p></section>`).join('')}
      ${pictures.join('')}`,'<button class="btn" data-action="workspace">내 작업으로</button>','wide');
  }
  async function savePreviousImage(kind) {
    if(!['draw','upload'].includes(kind))return;
    const src=await loadImageAsset(PREVIOUS_ARTWORK.id+'-'+kind);
    if(!src)return;
    const img=await loadImage(src), c=document.createElement('canvas');
    c.width=img.naturalWidth;c.height=img.naturalHeight;
    const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0);
    download(await canvasBlob(c),PREVIOUS_ARTWORK.title+'_'+(kind==='draw'?'나의색칠':'내가올린사진')+'.png');
  }
  function previousRecordLinks() {
    const links = ARCHIVED_ARTWORKS.filter(a => state.entries[a.id]).map(a =>
      `<button class="btn" data-action="resume-previous" data-id="${a.id}">〈${esc(a.title)}〉 이어 하기</button>`);
    if(state.entries[PREVIOUS_ARTWORK.id])links.push('<button class="btn" data-action="previous-work">〈공놀이하는 사람들〉 기록 보기</button>');
    if(!links.length)return '';
    return `<h3>이전 작품 기록</h3><p>전에 골랐던 작품의 감상 글과 그림을 다시 열어 보세요.</p><div class="button-row">${links.join('')}</div>`;
  }
  function openWorkspace(){openModal('내 작업 간직하기',`<h3>이 기기에서 이어 하기</h3><p>감상 글과 그림은 이 브라우저에 자동 저장돼요. 다른 학생과 기기를 함께 쓴다면 작업 파일을 저장한 뒤 ‘새로 시작하기’를 눌러 주세요.</p>${lastSaveError?'<p class="warning">이 기기에 그림을 자동 저장하지 못했어요. 아래 버튼으로 작업 파일을 꼭 저장해 주세요.</p>':''}<div class="button-row"><button class="btn primary" data-action="export-work">${icon('save')}작업 파일 저장</button><button class="btn" data-action="import-work">${icon('folder')}작업 파일 불러오기</button><input id="workFile" type="file" accept=".json,application/json" hidden></div><p class="storage-note">작업 파일(.json)에는 이름, 감상 글, 그림이 담겨요. 저장한 파일로 다른 기기에서도 이어 할 수 있어요.</p>${previousRecordLinks()}<h3>새로운 미술관 시작하기</h3><p>새 작품을 고르면 작품별 기록이 남아요. 모든 기록을 지우고 시작하려면 아래 버튼을 눌러 주세요.</p><div class="button-row"><button class="btn" data-action="clear-work">${icon('trash')}새로 시작하기</button></div>`);}
  async function finish(){const e=entry(),src=await activeImage();if(!src){toast(e.mode==='draw'?'나만의 그림을 먼저 그려 주세요.':'종이에 그린 작품 사진을 먼저 넣어 주세요.');return;}if(!e.ownTitle.trim()){showStudioPane('notes');toast('나의 작품에 제목을 붙여 주세요.');$('#ownTitle').focus();return;}if(!e.explanation.trim()){showStudioPane('notes');toast('어떤 점을 새롭게 표현했는지 소개해 주세요.');$('#explanation').focus();return;}openModal('나의 작은 전시가 열렸어요',`<h3 class="finish-congrats">${esc(e.ownTitle)}</h3><p class="finish-sub">한 점의 감상한 작품에 나의 이야기를 담았어요.</p><img class="finish-preview" src="${src}" alt="${esc(e.ownTitle)}"><p style="margin:14px 0;white-space:pre-wrap;overflow-wrap:anywhere">${esc(e.explanation)}</p><div class="finish-row"><button class="btn primary" data-action="export-final">${icon('download')}감상 + 작품 결과지 PNG</button><button class="btn" data-action="print-final">${icon('print')}인쇄 · PDF 저장</button></div><div class="button-row"><button class="btn small" data-action="export-art">${icon('download')}그림만 저장</button><button class="btn small" data-action="export-work">${icon('save')}이어 할 작업 파일 저장</button></div><details><summary>감상과 작품 결과지 미리보기</summary><div style="margin-top:15px">${paperHTML(true)}</div></details>`,'','wide');}

  render();
  if(state.stage===4&&entry().mode==='upload')loadImageAsset(`${state.selected}-upload`).then(()=>{if($('#uploadZone'))$('#uploadZone').innerHTML=uploadHTML();});
})();
