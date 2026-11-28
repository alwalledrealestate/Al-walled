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
  var more = document.getElementById('more'), mb = document.getElementById('morebtn');
  mb.addEventListener('click', function () { more.hidden = !more.hidden; mb.textContent = more.hidden ? 'عرض المزيد' : 'عرض أقل'; });
})();
