/* Thư viện Leading AI – tra cứu, giỏ hàng, thanh toán QR */
(function () {
  var ITEMS = window.TV_ITEMS || [], BUNDLE = window.TV_BUNDLE, TIERS = window.TV_TIERS || {}, API = window.TV_API;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var money = function (n) { return Number(n).toLocaleString('vi-VN') + 'đ'; };
  var nd = function (s) { return String(s).toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
  var byCode = {}; ITEMS.forEach(function (i) { byCode[i.c] = i; }); if (BUNDLE) byCode[BUNDLE.c] = BUNDLE;
  var src = ''; try { src = new URLSearchParams(location.search).get('src') || sessionStorage.getItem('lai_src') || ''; } catch (e) {}

  function call(fn, arg) {
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn: fn, arg: arg }) })
      .then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.error || 'Có lỗi, vui lòng thử lại.'); return j.data; });
  }

  /* ---------- giỏ hàng ---------- */
  var cart = []; try { cart = JSON.parse(localStorage.getItem('tv_cart') || '[]').filter(function (c) { return byCode[c] && byCode[c].st === 'paid'; }); } catch (e) {}
  function save() { try { localStorage.setItem('tv_cart', JSON.stringify(cart)); } catch (e) {} var n = $('#cartn'); if (n) { n.textContent = cart.length; n.parentNode.classList.toggle('has', cart.length > 0); } if (typeof bar === 'function' && typeof cbar !== 'undefined' && cbar) bar(); }
  function total() { if (cart.indexOf('LA-ALL') >= 0) return BUNDLE.p; return cart.reduce(function (s, c) { return s + byCode[c].p; }, 0); }
  function add(code) { if (!byCode[code] || byCode[code].st !== 'paid') return; if (cart.indexOf(code) < 0) { cart.push(code); try { window.laiHit && window.laiHit('cart', { p: '/gio/' + code }); } catch (e) {} } save(); openCart(); }
  function remove(code) { cart = cart.filter(function (c) { return c !== code; }); save(); openCart(); }

  function openCart() {
    var d = $('#drawer'); if (!d) return;
    var hasAll = cart.indexOf('LA-ALL') >= 0, h = '<div class="dw"><div class="dwh"><h2>Giỏ hàng</h2><button class="x" data-close>×</button></div>';
    if (!cart.length) h += '<p class="muted">Giỏ hàng đang trống. Hãy tìm bộ tài liệu theo nghề của bạn.</p>';
    cart.forEach(function (c) {
      var it = byCode[c], incl = hasAll && c !== 'LA-ALL';
      h += '<div class="ci"><div><b>' + esc(it.s) + '</b><span>' + esc(it.c) + '</span></div><div class="cp">' + (incl ? '<i>Đã gồm trong Trọn bộ</i>' : money(it.p)) + '<button data-rm="' + c + '" aria-label="Bỏ">×</button></div></div>';
    });
    if (cart.length && !hasAll) {
      var t = total(), more = BUNDLE.p - t;
      if (t >= BUNDLE.p) h += '<div class="up">Bạn đang trả ' + money(t) + '. Trọn bộ 12 tháng chỉ ' + money(BUNDLE.p) + '. <button data-add="LA-ALL">Đổi sang Trọn bộ</button></div>';
      else if (cart.length >= 2) h += '<div class="up">Thêm ' + money(more) + ' để lấy Trọn bộ 12 tháng, gồm cả các bộ sắp ra mắt. <button data-add="LA-ALL">Lấy Trọn bộ</button></div>';
    }
    if (cart.length) h += '<div class="tot"><span>Tổng cộng</span><b>' + money(total()) + '</b></div><button class="btn wide" data-checkout>Thanh toán bằng mã QR</button><p class="muted sm">Tài liệu gửi qua email ngay sau khi nhận được chuyển khoản.</p>';
    d.innerHTML = h + '</div>'; d.hidden = false;
  }

  /* ---------- thanh toán ---------- */
  var poll = null;
  function modal(h) { var m = $('#modal'); m.innerHTML = '<div class="mw"><button class="x" data-close>×</button>' + h + '</div>'; m.hidden = false; }
  function closeAll() { $('#drawer').hidden = true; $('#modal').hidden = true; if (poll) { clearInterval(poll); poll = null; } }
  function checkout() {
    $('#drawer').hidden = true;
    var names = cart.map(function (c) { return byCode[c].s; }).join(', ');
    modal('<h2>Thông tin nhận tài liệu</h2><p class="muted">' + esc(names) + ' · <b>' + money(total()) + '</b></p>' +
      '<form id="of" novalidate><label>Họ tên<input name="name" autocomplete="name" required></label><label>Email nhận file<input name="email" type="email" autocomplete="email" required></label>' +
      '<label>Số điện thoại<input name="phone" inputmode="tel" autocomplete="tel" required></label>' +
      '<label class="ck"><input type="checkbox" name="ok"><span>Tôi đồng ý với <a href="/dieu-khoan.html" target="_blank">điều khoản</a>: tài liệu số, hoàn tiền trong 7 ngày nếu không dùng được.</span></label>' +
      '<p class="err" id="oerr"></p><button class="btn wide" id="ogo">Tạo mã QR thanh toán</button></form>');
    $('#of').addEventListener('submit', function (ev) {
      ev.preventDefault(); var f = ev.target, err = $('#oerr'), go = $('#ogo'); err.textContent = '';
      var d = { name: f.name.value.trim(), email: f.email.value.trim(), phone: f.phone.value.trim(), items: cart.slice(), src: src };
      if (d.name.length < 2) { err.textContent = 'Vui lòng nhập họ tên.'; return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) { err.textContent = 'Email chưa đúng định dạng.'; return; }
      if (!/^0\d{9}$/.test(d.phone.replace(/\D/g, ''))) { err.textContent = 'Số điện thoại gồm 10 số, bắt đầu bằng 0.'; return; }
      if (!f.ok.checked) { err.textContent = 'Vui lòng đánh dấu đồng ý điều khoản.'; return; }
      go.disabled = true; go.textContent = 'Đang tạo đơn…';
      try { window.laiHit && window.laiHit('order', { p: '/dat/' + (d.items || []).join('+') }); } catch (e) {} call('tvOrder', d).then(function (o) { showPay(o, d.email); }).catch(function (e2) { err.textContent = e2.message || 'Mất kết nối, vui lòng thử lại.'; go.disabled = false; go.textContent = 'Tạo mã QR thanh toán'; });
    });
  }
  function showPay(o, email) {
    modal('<h2>Quét mã để thanh toán</h2><div class="pay"><img src="' + esc(o.qrUrl) + '" alt="Mã QR chuyển khoản" width="240" height="240"><div class="pi">' +
      '<div><span>Ngân hàng</span><b>' + esc(o.bank) + '</b></div><div><span>Số tài khoản</span><b>' + esc(o.accountNo) + '</b></div><div><span>Chủ tài khoản</span><b>' + esc(o.accountName) + '</b></div>' +
      '<div><span>Số tiền</span><b>' + money(o.amount) + '</b></div><div><span>Nội dung</span><b class="code">' + esc(o.code) + '</b></div></div></div>' +
      '<p class="wait" id="pst"><i class="dot"></i> Đang chờ chuyển khoản… Trang tự cập nhật khi nhận được tiền.</p><p class="muted sm">Ghi đúng nội dung <b>' + esc(o.code) + '</b> để hệ thống tự gửi tài liệu tới ' + esc(email) + '. Hướng dẫn này cũng đã được gửi vào email của bạn.</p>');
    poll = setInterval(function () {
      call('tvStatus', o.code).then(function (s) {
        if (s.status === 'paid') {
          clearInterval(poll); poll = null; cart = []; save();
          modal('<div class="done"><div class="tick">✓</div><h2>Thanh toán thành công</h2><p>Tài liệu đã được gửi tới <b>' + esc(email) + '</b>: file PDF đính kèm và link đọc trực tuyến. Nếu chưa thấy, hãy xem mục Quảng cáo hoặc Thư rác.</p><a class="btn" href="/">Về trang chủ</a></div>');
        } else if (s.status === 'short') { $('#pst').innerHTML = 'Đã nhận một phần. Còn thiếu <b>' + money(s.missing) + '</b>, vui lòng chuyển thêm với cùng nội dung.'; }
      }).catch(function () {});
    }, 5000);
  }

  /* ---------- báo khi có ---------- */
  function notify(code, q) {
    var it = byCode[code], what = it ? it.s : q;
    modal('<h2>' + (it ? 'Báo tôi khi có bộ “' + esc(what) + '”' : 'Yêu cầu bộ prompt cho “' + esc(what) + '”') + '</h2><p class="muted">Để lại email: bạn nhận ngay quà tặng 30 câu lệnh AI cho dân văn phòng và được báo khi bộ này phát hành.</p>' +
      '<form id="nf" novalidate><label>Họ tên<input name="name" autocomplete="name"></label><label>Email<input name="email" type="email" autocomplete="email"></label>' +
      '<label class="ck"><input type="checkbox" name="ok"><span>Tôi đồng ý nhận tài liệu và email hướng dẫn từ Leading AI. Hủy nhận bất cứ lúc nào.</span></label><p class="err" id="nerr"></p><button class="btn wide" id="ngo">Gửi</button></form>');
    $('#nf').addEventListener('submit', function (ev) {
      ev.preventDefault(); var f = ev.target, err = $('#nerr'), go = $('#ngo');
      var d = { name: f.name.value.trim(), email: f.email.value.trim(), job: what, consent: f.ok.checked, src: 'tv-' + (code || 'yeu-cau') };
      if (d.name.length < 2) { err.textContent = 'Vui lòng nhập họ tên.'; return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) { err.textContent = 'Email chưa đúng định dạng.'; return; }
      if (!d.consent) { err.textContent = 'Vui lòng đánh dấu đồng ý.'; return; }
      go.disabled = true; go.textContent = 'Đang gửi…';
      call('lead', d).then(function () { modal('<div class="done"><div class="tick">✓</div><h2>Đã ghi nhận</h2><p>Quà tặng đang trên đường tới hộp thư của bạn. Chúng tôi sẽ báo khi bộ “' + esc(what) + '” phát hành.</p></div>'); })
        .catch(function (e2) { err.textContent = e2.message || 'Mất kết nối, vui lòng thử lại.'; go.disabled = false; go.textContent = 'Gửi'; });
    });
  }

  /* ---------- hiển thị danh mục ---------- */
  function badge(it) { return it.st === 'free' ? '<span class="badge free">Miễn phí · đọc ngay</span>' : it.st === 'paid' ? '<span class="badge paid">Có sẵn · ' + money(it.p) + '</span>' : '<span class="badge soon">Sắp ra mắt</span>'; }
  function action(it) {
    if (it.st === 'free') return '<a class="btn sm" href="' + it.u + '">Đọc ngay</a>';
    if (it.st === 'paid') return (it.u ? '<a class="btn sm ghost" href="' + it.u + '">Xem chi tiết</a>' : '') + '<button class="btn sm" data-add="' + it.c + '">Thêm vào giỏ</button>';
    return '<button class="btn sm ghost" data-notify="' + it.c + '">Báo tôi khi có</button>';
  }
  function card(it) {
    var th = it.im ? '<a class="th" href="' + it.u + '"><img src="' + it.im + '" alt="' + esc(it.s) + '" loading="lazy" width="480" height="480"><span class="badge">Tải về tức thì</span></a>' :(it.tr === 'K' && it.u ? '<a class="th ph" href="' + it.u + '"><b>' + (it.st === 'free' ? 'Miễn phí' : it.n + ' kỹ năng') + '</b><span>' + esc(it.s.replace('Kỹ năng Claude: ', '')) + '</span></a>' : '');
    var top = it.st === 'paid' ? '' : badge(it);
    return '<div class="it ' + it.st + '">' + th + '<div class="ib">' + top + '<span class="cd">' + esc(it.c) + ' · ' + esc(it.s) + '</span><h3>' + (it.u ? '<a href="' + it.u + '">' + esc(it.t) + '</a>' : esc(it.t)) + '</h3><p>' + esc(it.h || it.d) + '</p>' + (it.st === 'paid' ? '<div class="cnt">' + esc(it.m) + '</div><div class="pz">' + money(it.p) + '</div>' : '') + '<div class="acts">' + action(it) + '</div></div></div>';
  }
  function row(it) { return '<div class="rw ' + it.st + '"><div class="ri">' + (it.im ? '<img src="' + it.im + '" alt="" width="52" height="52">' : '<span class="st">' + (it.st === 'soon' ? '○' : '✓') + '</span>') + '<div><b>' + esc(it.t) + '</b><span>' + esc(it.c) + ' · ' + esc(TIERS[it.tr] || 'Trọn bộ') + ' · ' + esc(it.d) + '</span></div></div><div class="ra">' + badge(it) + action(it) + '</div></div>'; }

  /* ---------- nhóm tài liệu, thẻ chọn nhóm ---------- */
  var GROUPS = [
    { id: 'ky-nang', tab: 'Kỹ năng Claude', title: 'Kỹ năng Claude', sub: 'cài một lần, Claude tự làm đúng quy trình', nw: 1, f: function (i) { return i.tr === 'K'; } },
    { id: 'prompt', tab: 'Prompt theo nghề', title: 'Bộ prompt theo nghề', sub: 'dán vào Claude, ChatGPT, Gemini là dùng', f: function (i) { return i.tr === 'C'; } },
    { id: 'theo-viec', tab: 'Prompt theo việc', title: 'Bộ prompt theo việc', sub: 'báo cáo, email, họp, tuyển dụng', f: function (i) { return i.tr === 'D'; } },
    { id: 'huan-luyen', tab: 'Huấn luyện AI', title: 'Huấn luyện AI thành trợ lý riêng', sub: 'hồ sơ mẫu, câu thử, lỗi cần tránh', f: function (i) { return i.tr === 'T'; } },
    { id: 'mien-phi', tab: 'Miễn phí', title: 'Tài liệu miễn phí', sub: 'đọc ngay, không cần đăng ký', f: function (i) { return i.st === 'free' || ((i.tr === 'A' || i.tr === 'P' || i.tr === 'B') && i.st === 'soon'); } }
  ];
  var sec = $('#sections'), tabs = $('#tabs');
  function setTab(id, scroll) {
    if (!sec) return;
    var known = GROUPS.some(function (g) { return g.id === id; }); if (!known) id = '';
    GROUPS.forEach(function (g) { var el = document.getElementById(g.id); if (el) el.hidden = !!id && g.id !== id; });
    if (tabs) tabs.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === id); });
    if (scroll && tabs) { var y = tabs.getBoundingClientRect().top + window.pageYOffset - 8; window.scrollTo({ top: y, behavior: 'smooth' }); }
  }
  function fromHash(scroll) { var h = (location.hash || '').slice(1); if (h === 'tier-A') h = 'mien-phi'; if (h === 'tier-C') h = 'prompt'; if (h === 'tier-T') h = 'huan-luyen'; if (h === 'tier-D') h = 'theo-viec'; if (GROUPS.some(function (g) { return g.id === h; })) setTab(h, scroll); }
  if (sec) {
    var h = '', th = '<button type="button" data-tab="" class="on">Tất cả</button>';
    GROUPS.forEach(function (g) {
      var all = ITEMS.filter(g.f), ready = all.filter(function (i) { return i.st !== 'soon'; }), soon = all.filter(function (i) { return i.st === 'soon'; });
      ready.sort(function (a, b) { return (a.st === 'free' ? 1 : 0) - (b.st === 'free' ? 1 : 0); });
      if (!all.length) return;
      th += '<button type="button" data-tab="' + g.id + '">' + esc(g.tab) + (g.nw ? ' <i>Mới</i>' : '') + ' <span>' + ready.length + '</span></button>';
      h += '<section class="tier" id="' + g.id + '"><h2>' + esc(g.title) + ' <span>' + ready.length + ' bộ có sẵn · ' + esc(g.sub) + '</span></h2>';
      if (ready.length) h += '<div class="grid">' + ready.map(card).join('') + '</div>';
      if (soon.length) h += '<details class="soonbox"><summary>Xem ' + soon.length + ' bộ sắp ra mắt và đăng ký nhận báo</summary>' + soon.map(row).join('') + '</details>';
      h += '</section>';
    });
    sec.innerHTML = h; if (tabs) tabs.innerHTML = th;
    fromHash(false); window.addEventListener('hashchange', function () { fromHash(true); });
  }
  /* ---------- thanh giỏ hàng cố định (điện thoại) ---------- */
  var cbar = document.createElement('div'); cbar.id = 'cbar'; cbar.hidden = true; document.body.appendChild(cbar);
  function bar() { if (!cart.length) { cbar.hidden = true; return; } cbar.innerHTML = '<span><b>' + cart.length + '</b> bộ trong giỏ · <b>' + money(total()) + '</b></span><button class="btn sm" data-opencart>Xem giỏ và thanh toán</button>'; cbar.hidden = false; }
  var q = $('#q'), res = $('#results');
  function search() {
    var v = nd(q.value.trim()); if (!v) { res.hidden = true; res.innerHTML = ''; return; }
    var toks = v.split(/\s+/), rank = { paid: 0, free: 1, soon: 2 };
    var hit = ITEMS.filter(function (i) { return toks.every(function (t) { return i.k.indexOf(t) >= 0; }); }).sort(function (a, b) { return rank[a.st] - rank[b.st]; });
    var h = '<h2>' + (hit.length ? hit.length + ' kết quả cho “' + esc(q.value.trim()) + '”' : 'Chưa có bộ nào cho “' + esc(q.value.trim()) + '”') + '</h2>';
    h += hit.slice(0, 12).map(row).join('');
    if (!hit.length) h += '<div class="rw"><div class="ri"><span class="st">＋</span><div><b>Đề nghị Leading AI viết bộ này</b><span>Các bộ được yêu cầu nhiều sẽ được viết trước.</span></div></div><div class="ra"><button class="btn sm" data-request>Gửi yêu cầu</button></div></div>';
    res.innerHTML = h; res.hidden = false;
  }
  var sT = 0, sSeen = {};
  function logSearch() {
    clearTimeout(sT); sT = setTimeout(function () {
      var v = q.value.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 60); if (v.length < 2 || sSeen[v] || /[@\d]{6,}/.test(v)) return; sSeen[v] = 1;
      var n = res.querySelectorAll('.rw [data-add], .rw a.btn').length ? 1 : 0;
      try { window.laiHit && window.laiHit('search', { p: '/tim/' + n + '/' + v }); } catch (e) {}
    }, 1500);
  }
  if (q) { q.addEventListener('input', logSearch); q.addEventListener('input', search); var q0 = ''; try { q0 = new URLSearchParams(location.search).get('q') || ''; } catch (e) {} if (q0) { q.value = q0; search(); } }

  document.addEventListener('click', function (ev) {
    var t = ev.target, a;
    if ((a = t.closest('[data-add]'))) { add(a.getAttribute('data-add')); }
    else if ((a = t.closest('[data-rm]'))) { remove(a.getAttribute('data-rm')); }
    else if ((a = t.closest('[data-notify]'))) { notify(a.getAttribute('data-notify')); }
    else if (t.closest('[data-request]')) { notify('', q.value.trim()); }
    else if (t.closest('[data-checkout]')) { checkout(); }
    else if ((a = t.closest('[data-g]'))) { var gm = $('#gm'); if (gm) { gm.src = a.getAttribute('data-g'); document.querySelectorAll('.ths button').forEach(function (b) { b.classList.toggle('on', b === a); }); } }
    else if (t.closest('#cartbtn') || t.closest('[data-opencart]')) { openCart(); }
    else if ((a = t.closest('#tabs button'))) { var id = a.getAttribute('data-tab'); setTab(id, true); try { history.replaceState(null, '', id ? '#' + id : location.pathname + location.search); } catch (e) {} }
    else if (t.closest('[data-close]') || t.id === 'drawer' || t.id === 'modal') { closeAll(); }
    else if (q && (a = t.closest('.chips button[data-q]'))) { q.value = a.getAttribute('data-q'); search(); q.focus(); }
    else if ((a = t.closest('.copy'))) {
      var txt = a.getAttribute('data-t'), lb = a.getAttribute('data-l') || 'Chép prompt', ok = function () { a.textContent = 'Đã chép'; setTimeout(function () { a.textContent = lb; }, 1500); };
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(ok, function () {}); else { var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (e) {} ta.remove(); }
    }
  });
  /* ---------- hỏi nhu cầu: việc nào muốn AI làm giúp ---------- */
  (function () {
    var ft = document.querySelector('footer'); if (!ft || document.getElementById('need')) return;
    var sec = document.createElement('section'); sec.id = 'need'; sec.className = 'need';
    sec.innerHTML = '<div class="wrap"><h2>Việc nào bạn muốn AI làm giúp nhất?</h2><p>Viết một dòng, không cần để lại email. Việc được nhắc nhiều nhất sẽ thành bộ tài liệu tiếp theo.</p>' +
      '<form id="needf" novalidate><input id="needq" maxlength="120" autocomplete="off" placeholder="Ví dụ: đối chiếu công nợ cuối tháng, soạn giáo án lớp 4, trả lời khách trên Shopee…" aria-label="Việc bạn muốn AI làm giúp"><button class="btn">Gửi</button></form><p class="needok" id="needok" hidden></p></div>';
    ft.parentNode.insertBefore(sec, ft);
    sec.querySelector('#needf').addEventListener('submit', function (ev) {
      ev.preventDefault(); var i = sec.querySelector('#needq'), v = i.value.trim().replace(/\s+/g, ' ').slice(0, 120), ok = sec.querySelector('#needok');
      if (v.length < 4) { i.focus(); return; }
      if (/@|\d{8,}/.test(v)) { ok.hidden = false; ok.textContent = 'Vui lòng chỉ mô tả công việc, không ghi email hay số điện thoại ở đây.'; return; }
      try { window.laiHit && window.laiHit('need', { p: '/can/' + v }); } catch (e) {}
      i.value = ''; ok.hidden = false;
      ok.innerHTML = 'Đã ghi nhận, cảm ơn bạn. <button type="button" class="lk" id="needn">Báo tôi khi có bộ tài liệu cho việc này</button>';
      sec.querySelector('#needn').addEventListener('click', function () { notify('', v); });
    });
  })();
  /* thanh mua dính đáy: trên điện thoại chỉ hiện sau khi khách đã kéo qua nút mua đầu tiên */
  (function () { var by = document.querySelector('.buy'), a = document.querySelector('.info .acts'); if (!by || !a) return;
    function f() { var on = a.getBoundingClientRect().bottom < 0; if (on !== by.classList.contains('on')) by.classList.toggle('on', on); }
    addEventListener('scroll', f, { passive: true }); f(); })();
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') closeAll(); });
  save();
})();
