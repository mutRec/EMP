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
// Data de naixement: s'accepta dd/mm/yyyy, AAAA-MM-DD (autofarcit),
// dígits seguits (ddmmyyyy) i altres separadors; sempre s'envia AAAA-MM-DD
// ---------------------------------------------------------------
const dataNaixementInput = document.getElementById('data_naixement');

function dataISO(yyyy, mm, dd) {
  if (!Number.isInteger(yyyy) || !Number.isInteger(mm) || !Number.isInteger(dd)) return null;
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  const data = new Date(yyyy, mm - 1, dd);
  if (data.getFullYear() !== yyyy || data.getMonth() !== mm - 1 || data.getDate() !== dd) return null;
  return `${String(yyyy).padStart(4, '0')}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
}

function parsearDataNaixement(valor) {
  const text = String(valor || '').trim();
  if (!text) return null;

  // Format ISO que posen alguns navegadors en autocompletar `bday`
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (iso) return dataISO(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const parts = text.split(/[/. -]/).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 3 && parts.every((p) => /^\d{1,4}$/.test(p))) {
    // AAAA-MM-DD amb altres separadors
    if (parts[0].length === 4) {
      return dataISO(Number(parts[0]), Number(parts[1]), Number(parts[2]));
    }

    let yyyy;
    if (parts[2].length === 4) yyyy = Number(parts[2]);
    else if (parts[2].length === 2) yyyy = 2000 + Number(parts[2]);
    else return null;

    let a = Number(parts[0]);
    let b = Number(parts[1]);
    // Autofarcit en anglès (MM/DD/AAAA): el segon valor és > 12
    if (b > 12 && a <= 12) [a, b] = [b, a];
    return dataISO(yyyy, b, a);
  }

  // Sense separadors: ddmmyyyy (escrit directament des del mòbil)
  const digits = text.replace(/\D/g, '');
  if (digits.length === 8) {
    return dataISO(Number(digits.slice(4)), Number(digits.slice(2, 4)), Number(digits.slice(0, 2)));
  }
  return null;
}

if (dataNaixementInput) {
  // No reescrivim el valor mentre s'escriu: només eliminem caràcters invalids
  dataNaixementInput.addEventListener('input', () => {
    const net = dataNaixementInput.value.replace(/[^\d/. -]/g, '').slice(0, 10);
    if (net !== dataNaixementInput.value) dataNaixementInput.value = net;
  });
  // En sortir del camp, el deixem en el format dd/mm/yyyy esperat
  dataNaixementInput.addEventListener('blur', () => {
    const iso = parsearDataNaixement(dataNaixementInput.value);
    if (iso) {
      const [yyyy, mm, dd] = iso.split('-');
      dataNaixementInput.value = `${dd}/${mm}/${yyyy}`;
    }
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

    const dataNaixementISO = parsearDataNaixement(document.getElementById('data_naixement').value);
    if (!dataNaixementISO) {
      setMissatge('Introdueix una data de naixement vàlida (per exemple, 14/12/2026).', 'error');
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