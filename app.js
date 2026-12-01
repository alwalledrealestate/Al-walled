(function () {
  var sold = window.SOLD || [];
  document.querySelectorAll('.badge').forEach(function (b) {
    var n = Number(b.getAttribute('data-unit'));
    var s = sold.indexOf(n) !== -1;
    b.textContent = s ? 'تم البيع' : 'متاحة';
    b.className = 'badge ' + (s ? 'sold' : 'avail');
    if (s) { var c = b.closest('.card, .ccard'); if (c) c.classList.add('is-sold'); }
  });
  var menu = document.getElementById('menu'), burger = document.getElementById('burger');
  burger.addEventListener('click', function () {
    var o = menu.classList.toggle('open'); burger.setAttribute('aria-expanded', o);
  });
  menu.addEventListener('click', function (e) { if (e.target.tagName === 'A') { menu.classList.remove('open'); burger.setAttribute('aria-expanded', false); } });
  var car = document.getElementById('car'), dots = document.querySelectorAll('#dots button');
  function step() { var f = car.firstElementChild; return f ? f.offsetWidth + 12 : 1; }
  car.addEventListener('scroll', function () {
    var i = Math.min(dots.length - 1, Math.round(Math.abs(car.scrollLeft) / step()));
    dots.forEach(function (d, k) { d.classList.toggle('on', k === i); });
  });
  dots.forEach(function (d, k) { d.addEventListener('click', function () { car.scrollTo({ left: -k * step(), behavior: 'smooth' }); }); });
  var compareTable = document.querySelector('#compare + p + .twrap table');
  if (compareTable) {
    var headers = Array.from(compareTable.querySelectorAll('thead th')).map(function (th) { return th.textContent.trim(); });
    compareTable.querySelectorAll('tbody tr').forEach(function (row, index) {
      var cells = Array.from(row.children);
      var unitCell = cells[0];
      var unitLink = unitCell.querySelector('a');
      var unitName = unitLink ? unitLink.textContent.trim() : String(index + 1);
      var panelId = 'unit-details-' + unitName.replace(/[^a-zA-Z0-9_-]/g, '');
      var toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'mobile-details-toggle';
      toggle.textContent = 'تفاصيل +';
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-controls', panelId);
      unitCell.appendChild(toggle);

      var detailRow = document.createElement('tr');
      detailRow.className = 'mobile-details-row';
      detailRow.hidden = true;
      detailRow.id = panelId;
      var detailCell = document.createElement('td');
      detailCell.colSpan = headers.length;
      var detailList = document.createElement('dl');
      detailList.className = 'mobile-details-list';
      cells.forEach(function (cell, cellIndex) {
        if ([0, 2, 4].indexOf(cellIndex) !== -1) return;
        var item = document.createElement('div');
        var term = document.createElement('dt');
        var value = document.createElement('dd');
        term.textContent = headers[cellIndex] || '';
        value.textContent = cell.textContent.trim();
        item.appendChild(term);
        item.appendChild(value);
        detailList.appendChild(item);
      });
      detailCell.appendChild(detailList);
      detailRow.appendChild(detailCell);
      row.parentNode.insertBefore(detailRow, row.nextSibling);

      toggle.addEventListener('click', function () {
        var open = detailRow.hidden;
        detailRow.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
        toggle.textContent = open ? 'إخفاء التفاصيل −' : 'تفاصيل +';
        row.classList.toggle('mobile-details-open', open);
      });
      row.addEventListener('click', function (event) {
        if (window.matchMedia('(min-width: 760px)').matches || event.target.closest('a, button')) return;
        toggle.click();
      });
    });
  }
  var more = document.getElementById('more'), mb = document.getElementById('morebtn');
  mb.addEventListener('click', function () { more.hidden = !more.hidden; mb.textContent = more.hidden ? 'عرض المزيد' : 'عرض أقل'; });
})();
