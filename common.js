// common.js — small helpers shared by every page

// Shortcut for document.getElementById
const $ = (id) => document.getElementById(id);

// Colors used on all pages
const COLORS = {
  ink:    '#1f2a33',
  muted:  '#56616b',
  line:   '#e4e2da',
  grid:   '#f1efe9',
  accent: '#2b7bbf',
  blue:   '#5a9bd5',
  warm:   '#d9774a',
};

// Set up a canvas that we draw on in "logical" units (width × height),
// but that stays sharp on high-resolution screens.
function setupCanvas(canvas, width, height) {
  const scale = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.W = width;
  ctx.H = height;
  return ctx;
}

// The page shrinks or stretches each canvas to fit the screen.
// This returns a font size that still looks about `px` pixels tall on screen.
function canvasFont(ctx, px = 13, weight = '') {
  const c = ctx.canvas;
  let shrink = 1;
  if (c.clientWidth && ctx.W) shrink = Math.min(c.clientWidth / ctx.W, c.clientHeight / ctx.H);
  shrink = Math.max(0.35, Math.min(shrink, 1.3));
  return `${weight}${(px / shrink).toFixed(1)}px -apple-system, "Helvetica Neue", Arial, sans-serif`;
}

// Draw a thin rectangle outline (used as a chart frame)
function strokeBox(ctx, left, top, width, height) {
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 1;
  ctx.strokeRect(left + 0.5, top + 0.5, width, height);
}

// Show negative numbers with a real minus sign: "-5" -> "−5"
const withMinus = (text) => String(text).replace('-', '−');

// Color the part of a slider track that is left of the thumb
function paintSliderTrack(slider) {
  const fraction = (slider.value - slider.min) / (slider.max - slider.min);
  slider.style.setProperty('--fill', fraction * 100 + '%');
}
document.addEventListener('input', (e) => {
  if (e.target.type === 'range') paintSliderTrack(e.target);
});

// Open / close the "About · 说明" dialog
window.addEventListener('load', () => {
  document.querySelectorAll('input[type=range]').forEach(paintSliderTrack);
  const dialog = $('about');
  const button = $('about-button');
  if (!dialog || !button) return;
  button.onclick = () => dialog.classList.add('open');
  dialog.onclick = (e) => {
    if (e.target === dialog || e.target.classList.contains('close')) dialog.classList.remove('open');
  };
});

// ---------- Presentation mode and keyboard control ----------
// ?present in the address (or the P key) switches to a projector-friendly layout.
// Keys:  ← →  move the slider (hold Shift for bigger steps)
//        Space  play / pause a slow sweep of the slider
//        D      dual lattice on / off (where a page has it)
//        E      estimate on / off (where a page has it)
//        N      press the page's own button (New sample, Again, Clear trace)
//        1–6    jump to a demo,  0  home page
//        F      full screen,  P  presentation mode on / off

const DEMO_PAGES = ['index.html', '1_percolation.html', '2_rule_of_fives.html', '3_ising_magnet.html',
                    '4_melt_ponds.html', '5_ice_albedo.html', '6_fragmentation.html'];
const SWEEP_SECONDS = 12;      // time for a full sweep from one end of the slider to the other
let sweepTimer = null;

function isPresenting() { return document.body.classList.contains('present'); }

function setPresenting(on) {
  document.body.classList.toggle('present', on);
  // Keep links between pages in the same mode
  document.querySelectorAll('a[href$=".html"], a[href*=".html?"]').forEach((link) => {
    link.href = link.getAttribute('href').split('?')[0] + (on ? '?present' : '');
  });
  window.dispatchEvent(new Event('resize'));   // let the pictures redraw at the new size
  if (on) showKeys();
}

function showKeys() {
  let box = document.querySelector('.keys');
  if (!box) {
    box = document.createElement('div');
    box.className = 'keys';
    box.textContent = '← →  slider    Space  sweep    N  new    D  dual    E  estimate    1–6  demos    F  full screen    P  exit';
    document.body.appendChild(box);
  }
  box.classList.add('show');
  setTimeout(() => box.classList.remove('show'), 4000);
}

// Move the slider and tell the page, the same way a drag would.
// `finished` is true when the value is final (pages that only react when the drag ends need this).
function moveSlider(slider, value, finished = true) {
  const min = Number(slider.min), max = Number(slider.max);
  slider.value = Math.max(min, Math.min(max, value));
  slider.dispatchEvent(new Event('input', { bubbles: true }));
  if (finished) slider.dispatchEvent(new Event('change', { bubbles: true }));
}

function stopSweep() { clearInterval(sweepTimer); sweepTimer = null; }

function toggleSweep(slider) {
  if (sweepTimer) {
    stopSweep();
    slider.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  const min = Number(slider.min), max = Number(slider.max), step = Number(slider.step) || 1;
  if (Number(slider.value) >= max) moveSlider(slider, min, false);      // start over from the left
  const stepsTotal = (max - min) / step;
  const delay = Math.max(30, SWEEP_SECONDS * 1000 / stepsTotal);
  sweepTimer = setInterval(() => {
    const next = Number(slider.value) + step;
    moveSlider(slider, next, next >= max);
    if (next >= max) stopSweep();
  }, delay);
}

document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const slider = document.querySelector('input[type=range]');
  const key = e.key.toLowerCase();

  if (key === 'p') { setPresenting(!isPresenting()); return; }
  if (key === 'f') {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
    return;
  }
  if (key >= '0' && key <= '6') {
    location.href = DEMO_PAGES[Number(key)] + (isPresenting() ? '?present' : '');
    return;
  }
  if (!slider) return;
  if (key === 'arrowleft' || key === 'arrowright') {
    e.preventDefault();
    stopSweep();
    const step = (Number(slider.step) || 1) * (e.shiftKey ? 5 : 1);
    moveSlider(slider, Number(slider.value) + (key === 'arrowright' ? step : -step));
  } else if (key === ' ') {
    e.preventDefault();
    toggleSweep(slider);
  } else if (key === 'e') {
    const est = document.getElementById('estimate');
    if (est) est.click();
  } else if (key === 'd') {
    const dual = document.getElementById('toggle-dual');
    if (dual) dual.click();
  } else if (key === 'n') {
    const button = document.querySelector('.small-button:not(.quiet)');
    if (button) button.click();
  }
});

window.addEventListener('load', () => {
  if (new URLSearchParams(location.search).has('present')) setPresenting(true);
});

// After a mouse click, take focus off the button so Space and arrows keep working
document.addEventListener('click', (e) => {
  if (e.target.closest && e.target.closest('button')) e.target.closest('button').blur();
});
