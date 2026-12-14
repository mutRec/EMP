// ---------------------------------------------------------------
// Configuració
// ---------------------------------------------------------------
const API_BASE = '/api';

const NIVELL_LABELS = {
  sensibilitzacio: 'Sensibilització',
  iniciacio: 'Iniciació',
  elemental: 'Elemental',
  professional: 'Professional',
  adults: 'Adults',
};

// ---------------------------------------------------------------
// Menú mòbil
// ---------------------------------------------------------------
const navToggle = document.getElementById('navToggle');
const navLinks = document.getElementById('navLinks');
const navOverlay = document.getElementById('navOverlay');

function toggleMenu(open) {
  const isOpen = open !== undefined ? open : !navLinks.classList.contains('open');
  navLinks.classList.toggle('open', isOpen);
  if (navOverlay) navOverlay.classList.toggle('show', isOpen);
  if (navToggle) {
    navToggle.setAttribute('aria-expanded', String(isOpen));
    navToggle.setAttribute('aria-label', isOpen ? 'Tancar menú' : 'Obrir menú');
  }
  document.body.style.overflow = isOpen ? 'hidden' : '';
}

if (navToggle && navLinks) {
  navToggle.addEventListener('click', () => toggleMenu());
  navLinks.querySelectorAll('a').forEach((a) =>
    a.addEventListener('click', () => toggleMenu(false))
  );
}

if (navOverlay) {
  navOverlay.addEventListener('click', () => toggleMenu(false));
}

// ---------------------------------------------------------------
// Capçalera transparenta a la portada, sòlida en fer scroll
// ---------------------------------------------------------------
const siteHeader = document.querySelector('.site-header');
if (siteHeader) {
  const updateHeader = () => {
    siteHeader.classList.toggle('is-scrolled', window.scrollY > 12);
  };
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });
}

// ---------------------------------------------------------------
// Carrusel de fotos del hero (fundit encreuat + progrés)
// ---------------------------------------------------------------
function initHeroSlider() {
  const hero = document.getElementById('hero');
  if (!hero) return;

  const slides = Array.from(hero.querySelectorAll('.hero-slide'));
  const dots = Array.from(hero.querySelectorAll('.hero-dot'));
  const dotsBox = hero.querySelector('.hero-dots');
  if (slides.length < 2 || dots.length !== slides.length) return;

  const DURATION = 6000;
  let index = 0;
  let timer = null;

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => show(index + 1), DURATION);
  }

  function show(next) {
    index = (next + slides.length) % slides.length;
    slides.forEach((slide, i) => slide.classList.toggle('is-active', i === index));
    dots.forEach((dot, i) => {
      const active = i === index;
      dot.classList.toggle('is-active', active);
      if (active) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
    schedule();
  }

  dots.forEach((dot, i) => dot.addEventListener('click', () => show(i)));

  // Lliscament horari a mòbil: passa de foto en lliscar cap a l'esquerra/dreta
  let touchStartX = null;
  let touchStartY = null;
  hero.addEventListener('touchstart', (e) => {
    const touch = e.changedTouches[0];
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
  }, { passive: true });
  hero.addEventListener('touchend', (e) => {
    if (touchStartX === null) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartX;
    const dy = touch.clientY - touchStartY;
    touchStartX = null;
    touchStartY = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      show(index + (dx < 0 ? 1 : -1));
    }
  }, { passive: true });

  if (dotsBox) {
    dotsBox.addEventListener('keydown', (e) => {
      let next = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (index + 1) % dots.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (index - 1 + dots.length) % dots.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = dots.length - 1;
      if (next !== null) {
        e.preventDefault();
        show(next);
        dots[next].focus();
      }
    });
  }

  // Bucle constant: sense pausa en passar el ratolí ni en enfocar els controls
  schedule();
}

document.addEventListener('DOMContentLoaded', initHeroSlider);

// ---------------------------------------------------------------
// Carregar els cursos disponibles al formulari
// ---------------------------------------------------------------
async function carregarCursos() {
  // ✅ CANVI: 'cursDesitjat' en lloc de 'curs'
  const selectCurs = document.getElementById('cursDesitjat');
  if (!selectCurs) {
    console.warn("⚠️ No s'ha trobat cap <select> amb id='cursDesitjat'");
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/cursos`);
    if (!response.ok) throw new Error('Error de xarxa');
    const cursos = await response.json();

    selectCurs.innerHTML = '';

    if (cursos.length === 0) {
      selectCurs.innerHTML = '<option value="">No hi ha cursos amb places disponibles ara mateix</option>';
      return;
    }

    selectCurs.innerHTML = '<option value="">Selecciona un curs</option>';

    const grups = {};
    cursos.forEach((curs) => {
      const nivell = curs.nivell || curs.nivell_id || 'altres';
      if (!grups[nivell]) grups[nivell] = [];
      grups[nivell].push(curs);
    });

    Object.keys(grups).forEach((nivell) => {
      const optgroup = document.createElement('optgroup');
      optgroup.label = NIVELL_LABELS[nivell] || nivell;
      grups[nivell].forEach((curs) => {
        const option = document.createElement('option');
        option.value = curs.id;
        const placesDisponibles = curs.places_disponibles !== undefined 
          ? curs.places_disponibles 
          : (curs.places_totals - curs.places_ocupades);
        const places = placesDisponibles === 1 ? '1 plaça' : `${placesDisponibles} places`;
        option.textContent = `${curs.nom} — ${Number(curs.preu).toFixed(0)}€ (${places})`;
        if (placesDisponibles <= 0) option.disabled = true;
        optgroup.appendChild(option);
      });
      selectCurs.appendChild(optgroup);
    });
  } catch (error) {
    console.error('Error carregant cursos:', error);
    selectCurs.innerHTML = '<option value="">No s\'han pogut carregar els cursos</option>';
  }
}

document.addEventListener('DOMContentLoaded', carregarCursos);

// ---------------------------------------------------------------
// Data de naixement: es mostra en dd/mm/yyyy i s'envia en yyyy-mm-dd
// ---------------------------------------------------------------
const dataNaixementInput = document.getElementById('data_naixement');

function formatarDataNaixement(valor) {
  const digits = String(valor).replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function dataNaixementAISO(valor) {
  const m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(String(valor).trim());
  if (!m) return null;
  const dd = Number(m[1]);
  const mm = Number(m[2]);
  const yyyy = Number(m[3]);
  const data = new Date(yyyy, mm - 1, dd);
  if (data.getFullYear() !== yyyy || data.getMonth() !== mm - 1 || data.getDate() !== dd) return null;
  return `${m[3]}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
}

if (dataNaixementInput) {
  dataNaixementInput.addEventListener('input', () => {
    const formatat = formatarDataNaixement(dataNaixementInput.value);
    dataNaixementInput.value = formatat;
    const digits = formatat.replace(/\D/g, '').length;
    const cursor = digits <= 2 ? digits : digits <= 4 ? digits + 1 : digits + 2;
    dataNaixementInput.setSelectionRange(cursor, cursor);
  });
  dataNaixementInput.addEventListener('blur', () => {
    dataNaixementInput.value = formatarDataNaixement(dataNaixementInput.value);
  });
}

// ---------------------------------------------------------------
// Enviar el formulari de matrícula
// ---------------------------------------------------------------
const form = document.getElementById('matriculaForm');
if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const missatgeEl = document.getElementById('missatge');
    const submitBtn = document.getElementById('submitBtn');

    const setMissatge = (text, tipus) => {
      missatgeEl.textContent = text;
      missatgeEl.className = `missatge show ${tipus}`;
    };

    setMissatge('Processant la teva sol·licitud…', 'info');
    submitBtn.disabled = true;

    const dataNaixementISO = dataNaixementAISO(document.getElementById('data_naixement').value);
    if (!dataNaixementISO) {
      setMissatge('Introdueix la data de naixement en format dd/mm/yyyy (per exemple, 14/12/2026).', 'error');
      submitBtn.disabled = false;
      return;
    }

    const formData = {
      nom_complet: document.getElementById('nom').value.trim(),
      email: document.getElementById('email').value.trim(),
      telefon: document.getElementById('telefon').value.trim(),
      data_naixement: dataNaixementISO,
      // ✅ CANVI: 'cursDesitjat' en lloc de 'curs'
      curs_id: parseInt(document.getElementById('cursDesitjat').value, 10),
      comentaris: document.getElementById('comentaris').value.trim(),
    };

    if (!formData.curs_id) {
      setMissatge('Selecciona un curs abans d\'enviar la matrícula.', 'error');
      submitBtn.disabled = false;
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/matricules`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (response.ok) {
        setMissatge(`✅ ${data.message}`, 'exit');
        form.reset();
        await carregarCursos();
      } else {
        setMissatge(`❌ ${data.error || 'Error desconegut'}`, 'error');
      }
    } catch (error) {
      setMissatge('❌ Error de connexió amb el servidor. Torna-ho a provar més tard.', 'error');
    } finally {
      submitBtn.disabled = false;
    }
  });
}

if (navOverlay) {
  navOverlay.addEventListener('click', () => toggleMenu(false));
}