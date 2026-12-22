(function(){
  'use strict';
  var DATA = window.LECTURES || [];
  var EXAMS = window.EXAMS || [];
  var MN = window.MNEMONICS || [];
  var STORE_KEY = 'geo.v1';
  var state = { screen:'home', lecture:null, tab:'summary', qi:0, search:'', exam:null, mnOpen:{} };

  var el = function(id){ return document.getElementById(id); };

  function loadStore(){ try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch(e){ return {}; } }
  function saveStore(s){ try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch(e){} }
  var store = loadStore();
  if(!store.exams) store.exams = {};
  if(!store.mn) store.mn = {};

  function prog(id){
    if(!store[id]) store[id] = {done:false, mcq:{}, tf:{}, essay:{}, blank:{}};
    return store[id];
  }

  /* ---------- theme ---------- */
  function applyTheme(t){
    document.documentElement.setAttribute('data-theme', t);
    var sun = el('theme-sun'), moon = el('theme-moon');
    if(sun) sun.hidden = (t !== 'dark');
    if(moon) moon.hidden = (t === 'dark');
    var btn = el('themeBtn');
    if(btn) btn.setAttribute('aria-label', t === 'dark' ? 'وضع النهار' : 'وضع الليل');
    var m = document.querySelector('meta[name="theme-color"]');
    if(m) m.setAttribute('content', t === 'dark' ? '#06211F' : '#0B3D3B');
  }
  function initTheme(){
    var t = store.theme;
    if(!t){ try { t = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; } catch(e){ t = 'light'; } }
    applyTheme(t);
  }

  // Latin digits inside Arabic text (design rule: numbers read faster in Latin form)
  var AR_DIGITS = {'٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9'};
  function fixNums(s){
    if(s==null) return '';
    return String(s).replace(/[٠-٩]/g, function(d){ return AR_DIGITS[d]; })
      .replace(/٪/g,'%').replace(/٫/g,'.');
  }
  function esc(s){
    return fixNums(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }
  function norm(s){
    return fixNums(s).replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي')
      .replace(/[\u064B-\u0652]/g,'').replace(/\s+/g,' ').trim();
  }

  function totalQ(l){ return l.mcq.length + l.tf.length + l.essay.length + l.blank.length; }
  function answeredQ(l, p){
    return Object.keys(p.mcq||{}).length + Object.keys(p.tf||{}).length + Object.keys(p.essay||{}).length + Object.keys(p.blank||{}).length;
  }
  function pctOf(l){
    var p = prog(l.id);
    if(p.done) return 100;
    var t = totalQ(l);
    if(!t) return 0;
    return Math.round(answeredQ(l,p)/t*100);
  }

  var topbarTitle = el('topbar-title'), topbarSub = el('topbar-sub'), backBtn = el('backBtn');
  var actionbar = el('actionbar'), nav = el('bottomnav');

  function setScreen(name){
    state.screen = name;
    document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('active'); });
    var sc = el('screen-'+name);
    if(sc) sc.classList.add('active');
    var tabbed = (name==='home' || name==='exams' || name==='mnemonics' || name==='progress');
    backBtn.hidden = tabbed;
    nav.style.display = tabbed ? 'flex' : 'none';
    actionbar.classList.add('hidden');
    actionbar.innerHTML = '';
    window.scrollTo(0,0);
  }
  function setNav(key){
    document.querySelectorAll('.nav-btn').forEach(function(b){
      b.classList.toggle('active', b.getAttribute('data-nav')===key);
    });
  }

  /* ---------- HOME ---------- */
  function renderHome(){
    var doneCount = DATA.filter(function(l){ return prog(l.id).done; }).length;
    el('hero-done').textContent = doneCount;
    el('hero-bar-fill').style.width = (doneCount/DATA.length*100)+'%';
    el('hero-note').textContent = doneCount===0
      ? 'ابدأ من المحاضرة الأولى، كل محاضرة بتفتح لوحدها.'
      : (doneCount===DATA.length ? 'خلصت السبع محاضرات. راجع الصور والأسئلة اللي غلطت فيها.' : 'كمّل من المحاضرة اللي وقفت عندها.');
    var host = el('lecture-list');
    host.innerHTML = '';
    DATA.forEach(function(l){
      var p = pctOf(l);
      var b = document.createElement('button');
      b.className = 'lec' + (prog(l.id).done ? ' done' : '');
      b.innerHTML =
        '<div class="lec-num">'+esc(String(l.id))+'</div>'+
        '<div class="lec-main">'+
          '<p class="lec-title">'+esc(l.title)+'</p>'+
          '<p class="lec-sub">'+esc(l.subtitle||'')+'</p>'+
          '<div class="lec-meta"><div class="mini-bar"><i style="width:'+p+'%"></i></div>'+
          '<span class="lec-pct">'+p+'%</span>'+(prog(l.id).done?'<span class="check">✓</span>':'')+'</div>'+
        '</div>';
      b.addEventListener('click', function(){ openLecture(l.id); });
      host.appendChild(b);
    });
    topbarTitle.textContent = 'جيولوجيا عامة';
    topbarSub.textContent = 'الفصل الأول · علم المعادن';
    setScreen('home');
    setNav('home');
  }

  /* ---------- LECTURE ---------- */
  var TABS = [
    {k:'summary', n:'الملخص'},
    {k:'qa', n:'مقالي + اختيار'},
    {k:'tf', n:'صح / غلط'},
    {k:'blank', n:'أكمل'},
    {k:'image', n:'صورة التلخيص'}
  ];

  function openLecture(id, tab){
    state.lecture = DATA.filter(function(l){ return l.id===id; })[0];
    state.tab = tab || 'summary';
    state.qi = 0;
    setScreen('lecture');
    topbarTitle.textContent = 'المحاضرة ' + state.lecture.id;
    topbarSub.textContent = state.lecture.title.replace(/^المحاضرة\s+\S+:\s*/,'');
    renderTabs();
    renderTab();
  }

  function renderTabs(){
    var host = el('tabs'); host.innerHTML='';
    TABS.forEach(function(t){
      var b = document.createElement('button');
      b.className = 'tab' + (state.tab===t.k?' active':'');
      b.textContent = t.n;
      b.addEventListener('click', function(){ state.tab=t.k; state.qi=0; renderTabs(); renderTab(); });
      host.appendChild(b);
    });
  }

  function renderTab(){
    var l = state.lecture;
    actionbar.classList.add('hidden'); actionbar.innerHTML='';
    if(state.tab==='summary') return renderSummary(l);
    if(state.tab==='qa') return renderQA(l);
    if(state.tab==='tf') return renderChoice(l, 'tf');
    if(state.tab==='blank') return renderBlank(l);
    if(state.tab==='image') return renderImage(l);
  }

  /* summary */
  function renderSummary(l){
    var body = el('lecture-body');
    body.innerHTML =
      '<div class="search"><svg viewBox="0 0 24 24" width="20" height="20"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16.5 16.5 21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'+
      '<input id="q-search" placeholder="دوّر على موضوع أو مصطلح" value="'+esc(state.search)+'"></div>'+
      '<div id="topics"></div>';
    var box = el('topics');
    function draw(filter){
      box.innerHTML='';
      var f = (filter||'').trim();
      var shown = 0;
      l.topics.forEach(function(t, ti){
        var txt = t.t + ' ' + t.points.map(function(p){ return p.ar + ' ' + (p.en||'') + ' ' + (p.explain||''); }).join(' ');
        if(f && txt.indexOf(f)===-1) return;
        shown++;
        var d = document.createElement('div');
        d.className = 'topic' + (f ? ' open' : (ti===0?' open':''));
        var pts = t.points.map(function(p){
          return '<div class="pt"><div class="pt-ar">'+esc(p.ar)+(p.en?' <span class="en">'+esc(p.en)+'</span>':'')+'</div>'+
                 (p.explain?'<div class="explain">'+esc(p.explain)+'</div>':'')+'</div>';
        }).join('');
        d.innerHTML = '<button class="topic-head"><h3>'+esc(t.t)+'</h3><span class="chev">▾</span></button>'+
                      '<div class="topic-body">'+pts+'</div>';
        d.querySelector('.topic-head').addEventListener('click', function(){ d.classList.toggle('open'); });
        box.appendChild(d);
      });
      if(!shown) box.innerHTML = '<div class="empty">مفيش حاجة بالاسم ده في المحاضرة.</div>';
    }
    draw(state.search);
    var input = el('q-search');
    input.addEventListener('input', function(){ state.search = input.value; draw(input.value); });

    var p = prog(l.id);
    actionbar.innerHTML = '<button class="btn '+(p.done?'ghost':'')+'" id="doneBtn">'+(p.done?'خلصتها ✓ (دوس للتراجع)':'علّم إنك خلصت المحاضرة')+'</button>';
    actionbar.classList.remove('hidden');
    el('doneBtn').addEventListener('click', function(){
      var pp = prog(l.id); pp.done = !pp.done; saveStore(store); renderTab();
    });
  }

  /* choice questions (mcq + tf) */
  function renderChoice(l, kind){
    var list = l[kind] || [];
    var p = prog(l.id);
    var i = Math.min(state.qi, list.length-1);
    var q = list[i];
    var answered = p[kind][i] !== undefined;
    var body = el('lecture-body');
    var opts = kind==='tf' ? ['صح','غلط'] : q.options;
    var correctIdx = kind==='tf' ? (q.answer ? 0 : 1) : q.answer;

    var html = '<div class="card"><div class="q-head"><span class="q-count">سؤال '+esc(String(i+1))+' من '+esc(String(list.length))+'</span>'+
      '<span class="q-count">'+(kind==='tf'?'صح / غلط':'اختيار متعدد')+'</span></div>'+
      '<p class="q-text">'+esc(q.q)+'</p>';
    opts.forEach(function(o, oi){
      var cls = 'opt';
      if(answered){
        if(oi===correctIdx) cls += ' right';
        else if(p[kind][i]===oi) cls += ' wrong';
        else cls += ' dim';
      }
      var key = (kind==='tf') ? (oi===0?'✓':'✗') : String(oi+1);
      html += '<button class="'+cls+'" data-oi="'+oi+'"><span class="k">'+key+'</span>'+
              '<span>'+esc(o)+'</span></button>';
    });
    html += '</div>';

    if(answered){
      html += '<div class="card"><div class="q-count" style="margin-bottom:10px">ليه الإجابة دي صح، وليه الباقي غلط</div>';
      if(kind==='tf'){
        html += '<div class="why '+(q.answer?'good':'bad')+'"><span class="tag">'+(q.answer?'صح':'غلط')+'</span>'+esc(q.why)+'</div>';
      } else {
        q.why.forEach(function(w, wi){
          html += '<div class="why '+(wi===correctIdx?'good':'bad')+'"><span class="tag">'+(wi===correctIdx?'صح':'غلط')+' · '+(wi+1)+'</span>'+esc(w)+'</div>';
        });
      }
      html += '</div>';
    }
    body.innerHTML = html;

    if(!answered){
      body.querySelectorAll('.opt').forEach(function(b){
        b.addEventListener('click', function(){
          var oi = parseInt(b.getAttribute('data-oi'),10);
          p[kind][i] = oi; saveStore(store); renderTab();
        });
      });
    }

    var last = i===list.length-1;
    if(answered){
      actionbar.innerHTML = '<button class="btn" id="nextBtn">'+(last?'خلاص، راجع من الأول':'السؤال اللي بعده')+'</button>';
      actionbar.classList.remove('hidden');
      el('nextBtn').addEventListener('click', function(){
        state.qi = last ? 0 : i+1; renderTab();
      });
    }
  }

  /* essay */
  function renderEssay(l){
    var list = l.essay || [];
    var p = prog(l.id);
    var i = Math.min(state.qi, list.length-1);
    var q = list[i];
    var seen = !!p.essay[i];
    var body = el('lecture-body');
    body.innerHTML = '<div class="card"><div class="q-head"><span class="q-count">سؤال '+esc(String(i+1))+' من '+esc(String(list.length))+'</span><span class="q-count">مقالي</span></div>'+
      '<p class="q-text">'+esc(q.q)+'</p>'+
      '<textarea id="essay-in" placeholder="اكتب إجابتك هنا، وبعدين قارنها بنقاط الإجابة."></textarea>'+
      '<p class="img-hint">اكتب إجابتك الأول، وبعدين اضغط «نقاط الإجابة».</p></div>'+
      (seen?'<div class="card"><div class="q-count" style="margin-bottom:6px">نقاط الإجابة المطلوبة</div>'+
        q.points.map(function(pt){ return '<div class="point"><span class="dot"></span><span>'+esc(pt)+'</span></div>'; }).join('')+'</div>':'');
    var ta = el('essay-in');
    ta.value = (p.essayText && p.essayText[i]) || '';
    ta.addEventListener('input', function(){ p.essayText = p.essayText||{}; p.essayText[i]=ta.value; saveStore(store); });
    var last = i===list.length-1;
    actionbar.innerHTML = '<button class="btn'+(seen?' ghost':'')+'" id="revealBtn">'+(seen?'نقاط الإجابة ظاهرة':'شوف نقاط الإجابة')+'</button>';
    actionbar.classList.remove('hidden');
    el('revealBtn').addEventListener('click', function(){
      if(!seen){ p.essay[i]=true; saveStore(store); renderTab(); }
      else { state.qi = last?0:i+1; renderTab(); }
    });
    if(seen){
      actionbar.innerHTML = '<button class="btn" id="nextBtn">'+(last?'خلصت المقالي':'السؤال اللي بعده')+'</button>';
      el('nextBtn').addEventListener('click', function(){ state.qi = last?0:i+1; renderTab(); });
    }
  }

  /* ---------- mixed page: essay + multiple choice in one page ---------- */
  function mcqCardHtml(q, i, p){
    var answered = p.mcq[i] !== undefined;
    var html = '<div class="q-head"><span class="q-count">اختيار متعدد · ' + esc(String(i+1)) + ' من ' + esc(String((state.lecture.mcq||[]).length)) + '</span>' +
      '<span class="type-tag">اختيار متعدد</span></div>' +
      '<p class="q-text">' + esc(q.q) + '</p>';
    q.options.forEach(function(o, oi){
      var cls = 'opt';
      if(answered){
        if(oi === q.answer) cls += ' right';
        else if(p.mcq[i] === oi) cls += ' wrong';
        else cls += ' dim';
      }
      html += '<button class="' + cls + '" data-oi="' + oi + '"><span class="k">' + String(oi+1) + '</span><span>' + esc(o) + '</span></button>';
    });
    if(answered){
      html += '<div class="qa-fb"><div class="q-count" style="margin-bottom:8px">ليه دي صح وليه الباقي غلط</div>';
      q.why.forEach(function(w, wi){
        html += '<div class="why ' + (wi === q.answer ? 'good' : 'bad') + '"><span class="tag">' + (wi === q.answer ? 'صح' : 'غلط') + ' · ' + (wi+1) + '</span>' + esc(w) + '</div>';
      });
      html += '</div>';
    }
    return html;
  }

  function essayCardHtml(q, i, p){
    var seen = !!p.essay[i];
    var txt = (p.essayText && p.essayText[i]) || '';
    var html = '<div class="q-head"><span class="q-count">مقالي · ' + esc(String(i+1)) + ' من ' + esc(String((state.lecture.essay||[]).length)) + '</span>' +
      '<span class="type-tag blue">مقالي</span></div>' +
      '<p class="q-text">' + esc(q.q) + '</p>' +
      '<textarea class="qa-text" placeholder="اكتب إجابتك، وبعدين افتح نقاط الإجابة وقارن.">' + esc(txt) + '</textarea>';
    if(seen){
      html += '<div class="qa-points"><div class="q-count" style="margin-bottom:6px">نقاط الإجابة المطلوبة</div>' +
        q.points.map(function(pt){ return '<div class="point"><span class="dot"></span><span>' + esc(pt) + '</span></div>'; }).join('') + '</div>';
    } else {
      html += '<button class="qa-reveal btn ghost" style="margin-top:12px;min-height:46px">نقاط الإجابة</button>';
    }
    return html;
  }

  function bindQaCard(card, kind, i, l){
    var p = prog(l.id);
    if(kind === 'mcq'){
      if(p.mcq[i] !== undefined) return;
      card.querySelectorAll('.opt').forEach(function(b){
        b.addEventListener('click', function(){
          p.mcq[i] = parseInt(b.getAttribute('data-oi'), 10);
          saveStore(store);
          card.innerHTML = mcqCardHtml(l.mcq[i], i, p);
          bindQaCard(card, 'mcq', i, l);
        });
      });
    } else {
      var ta = card.querySelector('.qa-text');
      if(ta){
        ta.addEventListener('input', function(){
          p.essayText = p.essayText || {};
          p.essayText[i] = ta.value;
          saveStore(store);
        });
      }
      var rev = card.querySelector('.qa-reveal');
      if(rev){
        rev.addEventListener('click', function(){
          p.essay[i] = true;
          saveStore(store);
          card.innerHTML = essayCardHtml(l.essay[i], i, p);
          bindQaCard(card, 'essay', i, l);
        });
      }
    }
  }

  function renderQA(l){
    var p = prog(l.id);
    var mcq = l.mcq || [], essay = l.essay || [];
    var body = el('lecture-body');
    var html = '<div class="card qa-top"><div class="q-head" style="margin-bottom:8px"><span class="lec-title" style="margin:0">' + esc(l.title) + '</span></div>' +
      '<div class="qa-chips">' +
        '<button class="chip" data-jump="qa-mcq">اختيار متعدد · ' + esc(String(mcq.length)) + '</button>' +
        '<button class="chip" data-jump="qa-essay">مقالي · ' + esc(String(essay.length)) + '</button>' +
      '</div>' +
      '<p class="img-hint" style="margin-top:8px">النوعين في نفس الصفحة: اختيار متعدد بالأول وبعده المقالي. إجاباتك بتتحفظ لوحدها.</p></div>' +
      '<h2 class="sec-title" id="qa-mcq">اختيار متعدد · ' + esc(String(mcq.length)) + ' سؤال</h2>';
    mcq.forEach(function(q, i){ html += '<div class="card qa-q" id="qam-' + i + '">' + mcqCardHtml(q, i, p) + '</div>'; });
    html += '<h2 class="sec-title" id="qa-essay">مقالي · ' + esc(String(essay.length)) + ' سؤال</h2>';
    essay.forEach(function(q, i){ html += '<div class="card qa-q" id="qae-' + i + '">' + essayCardHtml(q, i, p) + '</div>'; });
    body.innerHTML = html;

    body.querySelectorAll('.qa-chips .chip').forEach(function(ch){
      ch.addEventListener('click', function(){
        var t = el(ch.getAttribute('data-jump'));
        if(t) t.scrollIntoView({behavior:'smooth', block:'start'});
      });
    });
    mcq.forEach(function(q, i){ bindQaCard(el('qam-' + i), 'mcq', i, l); });
    essay.forEach(function(q, i){ bindQaCard(el('qae-' + i), 'essay', i, l); });

    actionbar.classList.add('hidden');
  }

  /* fill in the blank */
  function renderBlank(l){
    var list = l.blank || [];
    var p = prog(l.id);
    var i = Math.min(state.qi, list.length-1);
    var q = list[i];
    var done = p.blank[i] !== undefined;
    var body = el('lecture-body');
    var parts = q.q.split('____');
    var sent = '<span>'+esc(parts[0])+'</span><span class="blank-in">'+(done?esc(q.answer):'…………')+'</span><span>'+esc(parts[1]||'')+'</span>';
    body.innerHTML = '<div class="card"><div class="q-head"><span class="q-count">جملة '+esc(String(i+1))+' من '+esc(String(list.length))+'</span><span class="q-count">أكمل</span></div>'+
      '<p class="blank-sent">'+sent+'</p>'+
      (done?'':'<input class="input" id="blank-in" placeholder="اكتب الكلمة الناقصة" autocomplete="off"><div id="verdict"></div>')+
      (done?'<div class="verdict '+(p.blank[i]?'ok':'no')+'">'+(p.blank[i]?'إجابة صح ✓':'الإجابة الصح: '+esc(q.answer))+'</div>'+
            '<div class="why" style="margin-top:12px">'+esc(q.why)+'</div>':'')+
      '</div>';
    var last = i===list.length-1;
    if(!done){
      actionbar.innerHTML = '<button class="btn" id="checkBtn">صحّح إجابتي</button>';
      actionbar.classList.remove('hidden');
      el('checkBtn').addEventListener('click', function(){
        var val = (el('blank-in').value||'').trim();
        if(!val) return;
        var ok = norm(val)===norm(q.answer);
        p.blank[i] = ok; saveStore(store); renderTab();
      });
    } else {
      actionbar.innerHTML = '<button class="btn" id="nextBtn">'+(last?'خلصت الأكمل':'الجملة اللي بعدها')+'</button>';
      actionbar.classList.remove('hidden');
      el('nextBtn').addEventListener('click', function(){ state.qi = last?0:i+1; renderTab(); });
    }
  }

  /* image */
  function renderImage(l){
    var body = el('lecture-body');
    body.innerHTML = '<div class="imgwrap"><img id="sum-img" src="'+esc(l.image)+'" alt="صورة تلخيص '+esc(l.title)+'"></div>'+
      '<p class="img-hint">دوس على الصورة تكبر وتتنقل فيها.</p>'+
      '<div class="card"><div class="q-count" style="margin-bottom:6px">الصورة دي ملخص المحاضرة كله</div>'+
      '<div class="pt-ar">كل بلوك مرقّم = فكرة. اقرأها بالترتيب من 1 لآخر رقم، وبعدها ارجع للأسئلة.</div></div>';
    el('sum-img').addEventListener('click', function(){ openZoom(l.image); });
    actionbar.innerHTML = '<button class="btn" id="openImg">افتح الصورة بحجم كامل</button>';
    actionbar.classList.remove('hidden');
    el('openImg').addEventListener('click', function(){ openZoom(l.image); });
  }

  /* zoom */
  var zoomScale = 1, zx=0, zy=0, dragging=false, lastX=0, lastY=0, pinchStart=0, scaleStart=1;
  function applyZoom(){
    var img = el('zoom-img');
    img.style.transform = 'translate('+zx+'px,'+zy+'px) scale('+zoomScale+')';
  }
  function openZoom(src){
    var box = el('zoom');
    var img = el('zoom-img');
    img.src = src;
    zoomScale = 1; zx=0; zy=0; applyZoom();
    box.hidden = false;
    img.onload = function(){ img.style.maxHeight='none'; };
  }
  function closeZoom(){ el('zoom').hidden = true; }
  function bindZoom(){
    var box = el('zoom'), img = el('zoom-img');
    el('zoom-close').addEventListener('click', closeZoom);
    img.addEventListener('dblclick', function(){ zoomScale = zoomScale>1?1:2.4; zx=0; zy=0; applyZoom(); });
    img.addEventListener('pointerdown', function(e){
      if(e.isPrimary){ dragging=true; lastX=e.clientX; lastY=e.clientY; img.setPointerCapture(e.pointerId); }
    });
    img.addEventListener('pointermove', function(e){
      if(!dragging) return;
      zx += e.clientX-lastX; zy += e.clientY-lastY; lastX=e.clientX; lastY=e.clientY; applyZoom();
    });
    img.addEventListener('pointerup', function(){ dragging=false; });
    img.addEventListener('pointercancel', function(){ dragging=false; });
    img.addEventListener('touchstart', function(e){
      if(e.touches.length===2){ pinchStart = Math.hypot(e.touches[0].clientX-e.touches[1].clientX, e.touches[0].clientY-e.touches[1].clientY); scaleStart = zoomScale; }
    }, {passive:true});
    img.addEventListener('touchmove', function(e){
      if(e.touches.length===2){
        var d = Math.hypot(e.touches[0].clientX-e.touches[1].clientX, e.touches[0].clientY-e.touches[1].clientY);
        zoomScale = Math.max(1, Math.min(6, scaleStart*d/(pinchStart||d))); applyZoom();
      }
    }, {passive:true});
  }

  /* ---------- EXAMS ---------- */
  function autoCount(ex){ return ex.qs.filter(function(q){ return q.t!=='essay'; }).length; }
  function examById(id){ return EXAMS.filter(function(e){ return e.id===id; })[0]; }
  function typeLabel(t){ return t==='mcq'?'اختيار متعدد':(t==='tf'?'صح / غلط':(t==='blank'?'أكمل':'مقالي')); }
  function isRight(q, v){
    if(v===undefined || v===null || v==='') return false;
    if(q.t==='mcq') return v===q.a;
    if(q.t==='tf') return (v===0)===q.a;
    return norm(String(v))===norm(q.a);
  }
  function whyText(q){
    if(q.t==='mcq') return (q.w && q.w[q.a]) ? q.w[q.a] : '';
    return q.w || '';
  }
  function rightText(q){ return q.t==='tf' ? (q.a?'صح':'غلط') : (q.t==='mcq' ? q.o[q.a] : q.a); }
  function answerText(q, v){
    if(v===undefined || v===null || v==='') return 'مفيش إجابة';
    if(q.t==='tf') return v===0?'صح':'غلط';
    if(q.t==='mcq') return q.o[v];
    return String(v);
  }

  function renderExams(){
    setScreen('exams'); setNav('exams');
    topbarTitle.textContent = 'الامتحانات الشاملة';
    topbarSub.textContent = EXAMS.length + ' امتحانات · من السبع محاضرات';
    var host = el('exam-list'); host.innerHTML='';
    EXAMS.forEach(function(ex){
      var rec = store.exams[ex.id] || {};
      var auto = autoCount(ex);
      var essays = ex.qs.length - auto;
      var b = document.createElement('button');
      b.className = 'exam';
      b.innerHTML = '<div class="exam-top"><div class="exam-num">'+esc(String(ex.id))+'</div><div class="exam-main">'+
          '<p class="exam-title">'+esc(ex.title)+'</p><p class="exam-sub">'+esc(ex.sub)+'</p></div></div>'+
        '<div class="exam-foot">'+
          '<span class="pill">'+esc(String(ex.qs.length))+' سؤال</span>'+
          '<span class="pill">'+esc(String(auto))+' بدرجة</span>'+
          '<span class="pill">'+esc(String(essays))+' مقالي</span>'+
          (rec.best!=null ? '<span class="pill ok">أفضل نتيجة <span dir="ltr">'+esc(String(rec.best))+' / '+esc(String(auto))+'</span></span>' : '')+
          '<span class="exam-go">'+(rec.best!=null?'أعد الامتحان':'ابدأ')+'</span>'+
        '</div>';
      b.addEventListener('click', function(){ startExam(ex.id); });
      host.appendChild(b);
    });
  }

  function startExam(id){
    state.exam = { id:id, i:0, ans:[], rev:{}, done:false };
    renderExamQ();
  }

  function renderExamQ(){
    var ex = examById(state.exam.id);
    var i = state.exam.i, q = ex.qs[i];
    var body = el('exam-body');
    setScreen('exam');
    topbarTitle.textContent = ex.title;
    topbarSub.textContent = 'سؤال ' + (i+1) + ' من ' + ex.qs.length;
    var pct = Math.round(i/ex.qs.length*100);
    var html = '<div class="exam-progress"><i style="width:'+pct+'%"></i></div>'+
      '<div class="card"><div class="q-head"><span class="q-count">سؤال '+esc(String(i+1))+' من '+esc(String(ex.qs.length))+'</span>'+
      '<span class="type-tag">'+typeLabel(q.t)+'</span></div>'+
      '<p class="q-text">'+esc(q.q)+'</p>';
    if(q.t==='mcq' || q.t==='tf'){
      var opts = q.t==='tf' ? ['صح','غلط'] : q.o;
      opts.forEach(function(o, oi){
        var sel = state.exam.ans[i]===oi;
        html += '<button class="opt'+(sel?' picked':'')+'" data-oi="'+oi+'"><span class="k">'+((q.t==='tf')?(oi===0?'✓':'✗'):String(oi+1))+'</span><span>'+esc(o)+'</span></button>';
      });
    } else if(q.t==='blank'){
      html += '<input class="input" id="ex-blank" placeholder="اكتب الكلمة الناقصة" autocomplete="off" value="'+esc(state.exam.ans[i]||'')+'">';
    } else {
      html += '<textarea id="ex-essay" placeholder="اكتب إجابتك، وبعدها شوف نقاط الإجابة.">'+esc(state.exam.ans[i]||'')+'</textarea>';
      if(state.exam.rev[i]){
        html += '<div style="margin-top:14px"><div class="q-count" style="margin-bottom:6px">نقاط الإجابة المطلوبة</div>'+
          q.p.map(function(pt){ return '<div class="point"><span class="dot"></span><span>'+esc(pt)+'</span></div>'; }).join('')+'</div>';
      }
    }
    html += '</div>';
    body.innerHTML = html;

    if(q.t==='mcq' || q.t==='tf'){
      body.querySelectorAll('.opt').forEach(function(b){
        b.addEventListener('click', function(){
          state.exam.ans[i] = parseInt(b.getAttribute('data-oi'),10);
          renderExamQ();
        });
      });
    } else if(q.t==='blank'){
      var inp = el('ex-blank');
      inp.addEventListener('input', function(){ state.exam.ans[i] = inp.value; });
    } else {
      var ta = el('ex-essay');
      ta.addEventListener('input', function(){ state.exam.ans[i] = ta.value; });
    }

    var last = i===ex.qs.length-1;
    var prev = '<button class="btn ghost" id="prevBtn" style="flex:0 0 38%">السابق</button>';
    var nextLabel = last ? 'سلّم الامتحان' : 'التالي';
    var extra = '';
    if(q.t==='essay' && !state.exam.rev[i]) nextLabel = 'نقاط الإجابة';
    actionbar.innerHTML = '<div style="display:flex;gap:10px">'+(i>0?prev:'')+'<button class="btn" id="nextBtn">'+nextLabel+'</button></div>';
    actionbar.classList.remove('hidden');
    if(i>0){
      el('prevBtn').addEventListener('click', function(){ state.exam.i = i-1; renderExamQ(); });
    }
    el('nextBtn').addEventListener('click', function(){
      if(q.t==='essay' && !state.exam.rev[i]){
        state.exam.rev[i] = true; renderExamQ(); return;
      }
      if(last){ finishExam(); return; }
      state.exam.i = i+1; renderExamQ();
    });
  }

  function finishExam(){
    var ex = examById(state.exam.id);
    var score = 0, total = 0;
    ex.qs.forEach(function(q, i){
      if(q.t==='essay') return;
      total++;
      if(isRight(q, state.exam.ans[i])) score++;
    });
    var rec = store.exams[ex.id] || {tries:0};
    rec.tries = (rec.tries||0) + 1;
    rec.last = score;
    if(rec.best==null || score>rec.best) rec.best = score;
    store.exams[ex.id] = rec;
    saveStore(store);

    var pct = total ? Math.round(score/total*100) : 0;
    var rows = '';
    ex.qs.forEach(function(q, i){
      if(q.t==='essay') return;
      var ok = isRight(q, state.exam.ans[i]);
      rows += '<div class="rev"><div class="rev-mark '+(ok?'ok':'no')+'">'+(ok?'✓':'✗')+'</div><div>'+
        '<p class="rev-q">'+esc(q.q)+'</p>'+
        '<p class="rev-a">'+(ok ? 'إجابتك صح.' : 'إجابتك: <i>'+esc(answerText(q, state.exam.ans[i]))+'</i> — الصح: <b>'+esc(rightText(q))+'</b>.')+'</p>'+
        (ok ? '' : '<p class="rev-a" style="margin-top:4px">'+esc(whyText(q))+'</p>')+
        '</div></div>';
    });
    var essayList = '';
    ex.qs.forEach(function(q, i){
      if(q.t!=='essay') return;
      essayList += '<div class="rev"><div class="rev-mark ok">✎</div><div>'+
        '<p class="rev-q">'+esc(q.q)+'</p>'+
        '<p class="rev-a">'+q.p.map(function(pt){ return '• '+esc(pt); }).join('<br>')+'</p></div></div>';
    });

    var body = el('exam-body');
    body.innerHTML = '<div class="card" style="text-align:center">'+
        '<div class="q-count" style="margin-bottom:6px">نتيجتك في '+esc(ex.title)+'</div>'+
        '<div class="result-score" dir="ltr">'+esc(String(score))+' / '+esc(String(total))+'</div>'+
        '<div class="result-line" style="justify-content:center"><span class="result-cap">'+esc(String(pct))+'%</span>'+
        '<span class="result-cap">· أفضل نتيجة: <span dir="ltr">'+esc(String(rec.best))+' / '+esc(String(total))+'</span></span></div>'+
      '</div>'+
      '<div class="card"><div class="q-count" style="margin-bottom:6px">مراجعة الأسئلة</div>'+rows+'</div>'+
      (essayList?'<div class="card"><div class="q-count" style="margin-bottom:6px">الأسئلة المقالية — قارن إجابتك بالنقاط</div>'+essayList+'</div>':'');
    topbarSub.textContent = 'النتيجة';
    actionbar.innerHTML = '<div style="display:flex;gap:10px"><button class="btn ghost" id="backExams" style="flex:0 0 40%">الامتحانات</button><button class="btn" id="againBtn">أعد الامتحان</button></div>';
    actionbar.classList.remove('hidden');
    el('backExams').addEventListener('click', function(){ renderExams(); });
    el('againBtn').addEventListener('click', function(){ startExam(ex.id); });
    window.scrollTo(0,0);
  }

  /* ---------- MNEMONICS ---------- */
  function renderMnemonics(){
    setScreen('mnemonics'); setNav('mn');
    topbarTitle.textContent = 'صفحة الحفظ';
    topbarSub.textContent = MN.length + ' جملة حفظ';
    var host = el('mn-body'); host.innerHTML='';
    MN.forEach(function(c, idx){
      var open = state.mnOpen[idx] === undefined ? (idx===0) : state.mnOpen[idx];
      var d = document.createElement('div');
      d.className = 'mn' + (open?' open':'');
      d.innerHTML = '<button class="mn-head"><div class="mn-t"><p class="mn-title">'+esc(c.t)+'</p>'+
          '<p class="mn-sub">'+esc(c.sub)+'</p></div><span class="chev">▾</span></button>'+
        '<div class="mn-body">'+
          '<div class="mn-mnem">'+esc(c.m)+'</div>'+
          '<ul class="mn-items">'+c.items.map(function(it, i){
            return '<li><span class="n">'+esc(String(i+1))+'</span><span>'+esc(it)+'</span></li>';
          }).join('')+'</ul>'+
          '<div class="mn-hint">'+esc(c.h)+'</div>'+
        '</div>';
      d.querySelector('.mn-head').addEventListener('click', function(){
        state.mnOpen[idx] = d.classList.toggle('open');
      });
      host.appendChild(d);
    });
  }

  /* ---------- PROGRESS ---------- */
  function renderProgress(){
    setScreen('progress'); setNav('progress');
    topbarTitle.textContent = 'تقدّمي';
    topbarSub.textContent = 'الفصل الأول · علم المعادن';
    var rows = DATA.map(function(l){
      var p = prog(l.id);
      var t = totalQ(l);
      var a = answeredQ(l,p);
      return '<div class="card" style="margin-bottom:14px"><div class="q-head"><span class="lec-title" style="margin:0">'+esc(l.title)+'</span>'+
        '<span class="lec-pct">'+pctOf(l)+'%</span></div>'+
        '<div class="stat"><span>أسئلة اتحلّت</span><b dir="ltr">'+a+' / '+t+'</b></div>'+
        '<div class="stat"><span>اختيار متعدد</span><b dir="ltr">'+Object.keys(p.mcq).length+' / '+l.mcq.length+'</b></div>'+
        '<div class="stat"><span>صح / غلط</span><b dir="ltr">'+Object.keys(p.tf).length+' / '+l.tf.length+'</b></div>'+
        '<div class="stat"><span>مقالي</span><b dir="ltr">'+Object.keys(p.essay).length+' / '+l.essay.length+'</b></div>'+
        '<div class="stat"><span>أكمل</span><b dir="ltr">'+Object.keys(p.blank).length+' / '+l.blank.length+'</b></div>'+
        '<div class="stat"><span>المحاضرة</span><b>'+(p.done?'خلصت ✓':'لسه')+'</b></div></div>';
    }).join('');
    var exRows = EXAMS.map(function(ex){
      var rec = store.exams[ex.id] || {};
      return '<div class="stat"><span>'+esc(ex.title)+'</span><b>'+(rec.best!=null ? '<span dir="ltr">'+esc(String(rec.best))+' / '+esc(String(autoCount(ex)))+'</span>' : 'لسه')+'</b></div>';
    }).join('');
    el('progress-body').innerHTML = rows + '<div class="card"><div class="q-head"><span class="lec-title" style="margin:0">الامتحانات الشاملة</span></div>'+exRows+'</div>';
  }

  /* ---------- wire up ---------- */
  backBtn.addEventListener('click', function(){
    if(state.screen==='lecture'){ renderHome(); }
    else if(state.screen==='exam'){ renderExams(); }
    else { renderHome(); }
  });
  document.querySelectorAll('.nav-btn').forEach(function(b){
    b.addEventListener('click', function(){
      var t = b.getAttribute('data-nav');
      if(t==='home') renderHome();
      else if(t==='exams') renderExams();
      else if(t==='mn') renderMnemonics();
      else renderProgress();
    });
  });
  el('themeBtn').addEventListener('click', function(){
    var cur = document.documentElement.getAttribute('data-theme')==='dark' ? 'dark' : 'light';
    var nxt = cur==='dark' ? 'light' : 'dark';
    store.theme = nxt; saveStore(store); applyTheme(nxt);
  });
  initTheme();
  bindZoom();
  renderHome();
  // deep links for testing: #1/summary , #1/mcq , #exam/1 , #mn
  var m = (location.hash||'').replace('#','').split('/');
  if(m[0]==='exam' && m[1]){ startExam(parseInt(m[1],10)); }
  else if(m[0]==='mn'){ renderMnemonics(); }
  else if(m[0] && DATA.filter(function(l){ return String(l.id)===m[0]; }).length){
    openLecture(parseInt(m[0],10), m[1]||'summary');
  }
})();
