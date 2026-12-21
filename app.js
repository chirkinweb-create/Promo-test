(() => {
  'use strict';

  const hero = document.querySelector('.hero');
  const title = document.querySelector('.hero__title');
  const img = document.querySelector('.hero__img');
  const safeZone = document.querySelector('.safe-zone');
  const header = document.querySelector('.header');
  const fitFrame = document.querySelector('.fit__frame');
  const fitParallax = document.querySelector('.fit__parallax');
  const fitImg = document.querySelector('.fit__img');
  const fitHint = document.querySelector('.fit__hint');
  const fitCounter = document.querySelector('.fit__counter');
  const details = [...document.querySelectorAll('.detail')];
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobileQuery = window.matchMedia('(max-width: 768px), (orientation: portrait) and (max-aspect-ratio: 3/4)'); // как в styles.css

  /* ---------- Охранная зона: клавиша G ---------- */
  document.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyG' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.target.closest?.('input, textarea, [contenteditable]')) return;
    safeZone.hidden = !safeZone.hidden;
  });

  /* ---------- Шапка: линия снизу, когда Hero уже позади ---------- */
  const syncHeader = () => {
    header.classList.toggle('is-scrolled', window.scrollY > hero.offsetHeight - header.offsetHeight);
  };
  window.addEventListener('scroll', syncHeader, { passive: true });
  window.addEventListener('resize', syncHeader);
  syncHeader();

  /* ---------- Блок 2: фокус на деталях ---------- */
  let hintTimer = 0;
  let activeDetail = -1; // -1 — ничего не выбрано, фото в обычном масштабе
  const defaultHint = fitHint.textContent;
  function toggleDetail(index) {
    activeDetail = activeDetail === index ? -1 : index; // повторный клик снимает выбор
    const open = activeDetail !== -1;
    details.forEach((btn, i) => {
      btn.classList.toggle('is-active', i === activeDetail);
      btn.setAttribute('aria-pressed', String(i === activeDetail));
    });
    // Точку наезда при закрытии не сбрасываем — кадр отъезжает из того же места
    if (open) fitImg.dataset.focus = String(index);
    fitImg.classList.toggle('is-zoomed', open);
    fitCounter.textContent = open ? `0${index + 1} — 0${details.length}` : '';

    // Подпись мягко гаснет и проявляется с названием детали
    clearTimeout(hintTimer);
    fitHint.classList.add('is-swapping');
    hintTimer = setTimeout(() => {
      fitHint.textContent = open ? details[index].dataset.label : defaultHint;
      fitHint.classList.remove('is-swapping');
    }, 250);
  }
  details.forEach((btn, i) => btn.addEventListener('click', () => toggleDetail(i)));

  /* ---------- Блок 3: переключение оттенков ---------- */
  const shades = document.querySelector('.shades');
  const swatches = [...document.querySelectorAll('.swatch')];
  const shadeImgs = [...document.querySelectorAll('.stretch__img')];
  swatches.forEach((btn) => btn.addEventListener('click', () => {
    const shade = btn.dataset.shade;
    shades.dataset.shade = shade; // фон секции #E8E7E5 ↔ #DFDFDD — transition в CSS
    swatches.forEach((b) => {
      const on = b.dataset.shade === shade;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    shadeImgs.forEach((im) => im.classList.toggle('is-visible', im.dataset.shade === shade)); // кроссфейд 0.55s
  }));


  /* ---------- Блок 3: ползунок «Потяни» с пружинным возвратом ---------- */
  const track = document.querySelector('.pull__track');
  const pullValue = document.querySelector('.pull__value');
  const word = document.querySelector('.stretch__word');
  const shadeFrame = document.querySelector('.stretch__frame');
  const shadeZoom = document.querySelector('.stretch__zoom');

  // Пока тянут — жёсткая пружина почти без перелёта (бегунок идёт за пальцем).
  // Отпустили — мягкая пружина с лёгким перелётом за ноль: полотно «отскакивает» в исходную форму.
  const SPRING_DRAG = { k: 0.28, damping: 0.62 };
  const SPRING_RETURN = { k: 0.06, damping: 0.76 }; // ~0.75 с до покоя, перелёт ~9%
  const pull = { value: 0, velocity: 0, target: 0, dragging: false, raf: 0 };

  function renderPull() {
    const v = pull.value;
    const p = clamp(v, 0, 1); // бегунок и проценты не уходят за края, слово и кадр могут чуть перелететь
    track.style.setProperty('--p', p.toFixed(4));
    const pct = Math.round(p * 100);
    pullValue.textContent = `${pct}%`;
    track.setAttribute('aria-valuenow', String(pct));
    track.setAttribute('aria-valuetext', `${pct}%`);

    const w = clamp(v, -0.08, 1);
    word.style.setProperty('--ls', `${(0.08 + 0.34 * w).toFixed(4)}em`);            // 0.08 → 0.42em
    word.style.transform = `scaleX(${(1 + 0.12 * w).toFixed(4)})`;                    // до 1.12, без scaleY
    const inset = (3 * (1 - w)).toFixed(3);                                            // inset(0 3%) → inset(0)
    shadeFrame.style.clipPath = `inset(0 ${inset}% 0 ${inset}%)`;
    shadeZoom.style.transform = `scale(${(1 + 0.06 * Math.max(w, 0)).toFixed(4)})`;  // 1.0 → 1.06
  }

  function stepPull() {
    const s = pull.dragging ? SPRING_DRAG : SPRING_RETURN;
    pull.velocity += (pull.target - pull.value) * s.k;
    pull.velocity *= s.damping;
    pull.value += pull.velocity;
    const settled = !pull.dragging && Math.abs(pull.value) < 0.0005 && Math.abs(pull.velocity) < 0.0005;
    if (settled) { pull.value = 0; pull.velocity = 0; }
    renderPull();
    pull.raf = settled ? 0 : requestAnimationFrame(stepPull);
  }

  function kickPull() {
    if (motionQuery.matches) {
      // Без анимаций: бегунок следует за рукой напрямую, после отпускания сразу в 0
      pull.value = pull.dragging ? pull.target : 0;
      pull.velocity = 0;
      renderPull();
      return;
    }
    if (!pull.raf) pull.raf = requestAnimationFrame(stepPull);
  }

  const targetFromPointer = (e) => {
    const r = track.getBoundingClientRect();
    return clamp((e.clientX - r.left) / r.width, 0, 1);
  };

  track.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    track.setPointerCapture(e.pointerId);
    pull.dragging = true;
    pull.target = targetFromPointer(e);
    kickPull();
  });
  track.addEventListener('pointermove', (e) => {
    if (!pull.dragging) return;
    pull.target = targetFromPointer(e);
    kickPull();
  });
  const releasePull = () => {
    if (!pull.dragging) return;
    pull.dragging = false;
    pull.target = 0; // возврат в форму
    kickPull();
  };
  track.addEventListener('pointerup', releasePull);
  track.addEventListener('pointercancel', releasePull);
  track.addEventListener('lostpointercapture', releasePull);

  // Клавиатура: стрелки тянут, отпускание клавиши — возврат
  track.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 0.1, ArrowUp: 0.1, ArrowLeft: -0.1, ArrowDown: -0.1 }[e.key];
    if (step === undefined && e.key !== 'End') return;
    e.preventDefault();
    pull.dragging = true;
    pull.target = e.key === 'End' ? 1 : clamp(pull.target + step, 0, 1);
    kickPull();
  });
  track.addEventListener('keyup', releasePull);
  track.addEventListener('blur', releasePull);

  /* ---------- Блок 2: раскрытие clip-path и параллакс фото ---------- */
  function updateFit() {
    const vh = window.innerHeight;
    const r = fitFrame.getBoundingClientRect();
    if (r.bottom < 0 || r.top > vh) return;
    const p = clamp((vh - r.top) / (vh * 0.75), 0, 1); // 0 — кадр только показался, 1 — вошёл на ¾ экрана
    const inset = 8 * Math.pow(1 - p, 3);              // inset(8% 0 8% 0) → inset(0)
    fitFrame.style.clipPath = `inset(${inset.toFixed(2)}% 0% ${inset.toFixed(2)}% 0%)`;
    const offset = (r.top + r.height / 2 - vh / 2) / vh; // -1..1 относительно центра экрана
    // scale 1.06 даёт запас по 3% сверху и снизу — сдвиг не открывает края, пропорции не меняются
    fitParallax.style.transform = `translate3d(0, ${(-offset * 3).toFixed(3)}%, 0) scale(1.06)`;
  }

  /* ---------- Состояние механики ---------- */
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  const pointer = { x: 0, y: 0, sx: 0, sy: 0, tx: 0, ty: 0 }; // -1..1: t — курсор, s — промежуточное, x/y — итог
  const stretch = { value: 0, velocity: 0 };           // пружина «растяжения ткани»
  let lastScrollY = window.scrollY;
  let scrollVel = 0;
  let exit = 0; // разъезд заголовка на мобильном 0..1
  let lastFrame = 0;
  let rafId = 0;

  window.addEventListener('pointermove', (e) => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  document.documentElement.addEventListener('pointerleave', () => {
    pointer.tx = 0;
    pointer.ty = 0;
  });

  function frame(now) {
    rafId = requestAnimationFrame(frame);

    const y = window.scrollY;
    scrollVel = lerp(scrollVel, Math.abs(y - lastScrollY), 0.25);
    lastScrollY = y;

    updateFit();

    const heroH = hero.offsetHeight;
    if (y > heroH) return; // hero за экраном — не пишем стили

    // Двойное сглаживание: движение мягко разгоняется и мягко останавливается.
    // Считаем от времени, а не от кадров — на 60 и 144 Гц одинаково
    const ease = 1 - Math.exp(-Math.min(now - lastFrame, 50) / 220);
    lastFrame = now;
    pointer.sx = lerp(pointer.sx, pointer.tx, ease);
    pointer.sy = lerp(pointer.sy, pointer.ty, ease);
    pointer.x = lerp(pointer.x, pointer.sx, ease);
    pointer.y = lerp(pointer.y, pointer.sy, ease);

    const progress = clamp(y / heroH, 0, 1);

    // Натяжение — только от скролла (полностью к ~⅓ экрана). От курсора трекинг не меняем: буквы дрожат.
    // Пружина даёт мягкий перелёт и упругий возврат, когда скролл возвращается наверх.
    const target = clamp(progress * 3, 0, 1) + Math.min(scrollVel * 0.004, 0.1);
    stretch.velocity += (target - stretch.value) * 0.07; // жёсткость
    stretch.velocity *= 0.8;                               // затухание
    stretch.value += stretch.velocity;

    // Верх ограничен 1 — scaleX не превышает 1.05
    title.style.setProperty('--open', Math.min(stretch.value, 1).toFixed(4));
    if (mobileQuery.matches) {
      // Мобильный: без сдвига вниз — слова уезжают за левый и правый край, пока заголовок ещё на экране
      exit = lerp(exit, clamp(progress / 0.45, 0, 1), 0.2);
      title.style.setProperty('--exit', exit.toFixed(4));
      title.style.transform = 'none';
      title.style.opacity = '1';
    } else {
      // Вертикаль: слова запаздывают относительно скролла и растворяются к выходу первого экрана
      // Курсор: заголовок плывёт за ним, фото — навстречу, получается глубина
      title.style.transform = `translate3d(${(pointer.x * 16).toFixed(2)}px, ${(y * 0.3 + pointer.y * 8).toFixed(2)}px, 0)`;
      title.style.opacity = (1 - clamp(progress / 0.55, 0, 1)).toFixed(3);
    }

    // Фото: идёт медленнее скролла (translateY 0 → 10%), scale 1.055 → 1.08, противофаза курсору.
    // Ход в % от кадра; scale 1.055 даёт запас 2.75% по бокам и 1.1% сверху — края не открываются
    const breath = (Math.sin(now / 1000 * (Math.PI * 2 / 7)) + 1) / 2;
    const scale = 1.055 + breath * 0.005 + progress * 0.025;
    const tx = -pointer.x * 2.5;
    const ty = -pointer.y * 1;
    img.style.transform = `translate3d(${tx.toFixed(3)}%, ${(progress * 10 + ty).toFixed(3)}%, 0) scale(${scale.toFixed(4)})`;
  }

  function start() {
    if (!rafId) rafId = requestAnimationFrame(frame);
  }

  function stop() {
    cancelAnimationFrame(rafId);
    rafId = 0;
    title.style.removeProperty('--open');
    title.style.removeProperty('--exit');
    title.style.removeProperty('transform');
    title.style.removeProperty('opacity');
    img.style.removeProperty('transform');
    fitFrame.style.removeProperty('clip-path');
    fitParallax.style.removeProperty('transform');
  }

  const sync = () => (motionQuery.matches ? stop() : start());
  motionQuery.addEventListener('change', sync);
  sync();
})();
