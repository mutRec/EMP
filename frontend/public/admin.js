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

const ESTAT_CLASSES = {
  pendent: 'badge--pendent',
  confirmada: 'badge--confirmada',
  'cancel·lada': 'badge--cancel',
};

// Icones SVG reutilitzables per a les accions de les taules
const ICON_EDIT = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
  <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
  <path d="M16.5 9.5 21 5a2.12 2.12 0 0 0-3-3l-4.5 4.5-1 5z"/>
</svg>`;

const ICON_DELETE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
  <path d="M3 6h18"/>
  <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/>
  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
  <path d="M10 11v6"/>
  <path d="M14 11v6"/>
</svg>`;

const ICON_EYE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/>
  <circle cx="12" cy="12" r="3"/>
</svg>`;

let cursosCache = [];
let matriculesCache = [];

// ---------------------------------------------------------------
// Utilitats
// ---------------------------------------------------------------
async function apiFetch(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (response.status === 401) {
    mostrarLogin();
    throw new Error('No autenticat');
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Error inesperat');
  }
  return data;
}

function mostrarToast(missatge, esError = false) {
  const toast = document.getElementById('toast');
  toast.textContent = missatge;
  toast.className = `toast show ${esError ? 'error' : ''}`;
  setTimeout(() => toast.classList.remove('show'), 3200);
}

function formatDataHora(iso) {
  return new Date(iso).toLocaleString('ca-ES', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

// ---------------------------------------------------------------
// Autenticació
// ---------------------------------------------------------------
function mostrarLogin() {
  document.getElementById('loginWrap').style.display = 'flex';
  document.getElementById('adminApp').style.display = 'none';
}

function mostrarApp(username) {
  document.getElementById('loginWrap').style.display = 'none';
  document.getElementById('adminApp').style.display = 'block';
  document.getElementById('adminUsername').textContent = username;
  document.getElementById('adminAvatar').textContent = username.charAt(0).toUpperCase();
  carregarTot();
}

async function comprovarSessio() {
  try {
    const data = await apiFetch('/auth/me');
    mostrarApp(data.username);
  } catch (err) {
    mostrarLogin();
  }
}

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errorEl = document.getElementById('loginError');
  const btn = document.getElementById('loginBtn');
  errorEl.classList.remove('show');
  btn.disabled = true;
  btn.textContent = 'Accedint…';

  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;

  try {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Error iniciant sessió');
    mostrarApp(data.username);
    document.getElementById('loginForm').reset();
  } catch (err) {
    errorEl.textContent = err.message;
    errorEl.classList.add('show');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Iniciar sessió';
  }
});

document.getElementById('logoutBtn').addEventListener('click', async () => {
  try {
    await fetch(`${API_BASE}/auth/logout`, { method: 'POST', credentials: 'include' });
  } finally {
    mostrarLogin();
  }
});

// ---------------------------------------------------------------
// Càrrega general
// ---------------------------------------------------------------
async function carregarTot() {
  await Promise.all([carregarStats(), carregarCursosAdmin(), carregarMatricules()]);
}

// ---------------------------------------------------------------
// Estadístiques
// ---------------------------------------------------------------
async function carregarStats() {
  try {
    const s = await apiFetch('/admin/stats');
    document.getElementById('statTotal').textContent = s.total;
    document.getElementById('statPendents').textContent = s.pendents;
    document.getElementById('statConfirmades').textContent = s.confirmades;
    document.getElementById('statCancelades').textContent = s.cancelades;
    document.getElementById('statIngressos').textContent = `${Number(s.ingressos_estimats).toFixed(0)} €`;
    document.getElementById('statPlaces').textContent = `${s.places_disponibles}/${s.places_totals}`;
  } catch (err) {
    console.error(err);
  }
}

// ---------------------------------------------------------------
// MATRÍCULES
// ---------------------------------------------------------------
function construirQuery() {
  const params = new URLSearchParams();
  const estat = document.getElementById('filterEstat').value;
  const cursId = document.getElementById('filterCurs').value;
  const q = document.getElementById('filterCerca').value.trim();
  if (estat) params.set('estat', estat);
  if (cursId) params.set('curs_id', cursId);
  if (q) params.set('q', q);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

async function carregarMatricules() {
  const tbody = document.getElementById('matriculesBody');
  tbody.innerHTML = '<tr class="empty-row"><td colspan="7">Carregant dades…</td></tr>';
  matriculesCache = [];
  actualitzarBotonsExport();

  try {
    const matricules = await apiFetch(`/admin/matricules${construirQuery()}`);
    matriculesCache = matricules;
    actualitzarBotonsExport();

    if (matricules.length === 0) {
      tbody.innerHTML = '<tr class="empty-row"><td colspan="7">No hi ha matrícules amb aquests filtres.</td></tr>';
      return;
    }

    tbody.innerHTML = '';
    matricules.forEach((m, index) => {
      const tr = document.createElement('tr');
      const badgeClass = ESTAT_CLASSES[m.estat] || '';
      tr.innerHTML = `
        <td data-label="Data"><span class="cell-value">${formatDataHora(m.data_matricula)}</span></td>
        <td data-label="Alumne"><span class="cell-value"><strong>${escapeHtml(m.nom_complet)}</strong><br><span style="font-size:0.78rem;color:var(--color-ink-soft);">${NIVELL_LABELS[m.nivell] || m.nivell}</span></span></td>
        <td data-label="Contacte"><span class="cell-value">${escapeHtml(m.email)}<br><span style="font-size:0.78rem;color:var(--color-ink-soft);">${escapeHtml(m.telefon || '')}</span></span></td>
        <td data-label="Curs"><span class="cell-value">${escapeHtml(m.curs_nom)}</span></td>
        <td data-label="Preu"><span class="cell-value">${Number(m.preu).toFixed(0)} €</span></td>
        <td data-label="Estat"><span class="cell-value"><span class="badge ${badgeClass}">${m.estat}</span></span></td>
        <td class="actions-cell" data-label="Accions"><span class="cell-value">
          <select class="estat-select" data-id="${m.matricula_id}" title="Canviar estat">
            <option value="pendent" ${m.estat === 'pendent' ? 'selected' : ''}>Pendent</option>
            <option value="confirmada" ${m.estat === 'confirmada' ? 'selected' : ''}>Confirmada</option>
            <option value="cancel·lada" ${m.estat === 'cancel·lada' ? 'selected' : ''}>Cancel·lada</option>
          </select>
          ${m.comentaris ? `<button class="icon-btn icon-btn--info" type="button" data-veure-comentaris="${index}" title="Veure comentaris" aria-label="Veure comentaris">${ICON_EYE}</button>` : ''}
          <button class="icon-btn icon-btn--danger" type="button" data-delete-matricula="${m.matricula_id}" title="Eliminar matrícula" aria-label="Eliminar matrícula">${ICON_DELETE}</button>
        </span></td>
      `;
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll('.estat-select').forEach((select) => {
      select.addEventListener('change', () => canviarEstatMatricula(select.dataset.id, select.value));
    });
    tbody.querySelectorAll('[data-delete-matricula]').forEach((btn) => {
      btn.addEventListener('click', () => eliminarMatricula(btn.dataset.deleteMatricula));
    });
    tbody.querySelectorAll('[data-veure-comentaris]').forEach((btn) => {
      btn.addEventListener('click', () => obrirComentaris(Number(btn.dataset.veureComentaris)));
    });
  } catch (err) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="7">Error carregant les matrícules: ${escapeHtml(err.message)}</td></tr>`;
  }
}

async function canviarEstatMatricula(id, estat) {
  try {
    await apiFetch(`/admin/matricules/${id}/estat`, {
      method: 'PATCH',
      body: JSON.stringify({ estat }),
    });
    mostrarToast('Estat actualitzat correctament.');
    await Promise.all([carregarMatricules(), carregarStats(), carregarCursosAdmin()]);
  } catch (err) {
    mostrarToast(err.message, true);
    await carregarMatricules();
  }
}

async function eliminarMatricula(id) {
  if (!confirm('Segur que vols eliminar aquesta matrícula? Aquesta acció no es pot desfer.')) return;
  try {
    await apiFetch(`/admin/matricules/${id}`, { method: 'DELETE' });
    mostrarToast('Matrícula eliminada.');
    await Promise.all([carregarMatricules(), carregarStats(), carregarCursosAdmin()]);
  } catch (err) {
    mostrarToast(err.message, true);
  }
}

function obrirComentaris(index) {
  const matricula = matriculesCache[index];
  if (!matricula) return;
  document.getElementById('comentarisAlumne').textContent = matricula.nom_complet;
  document.getElementById('comentarisText').textContent = matricula.comentaris || '';
  document.getElementById('comentarisModalOverlay').classList.add('show');
}

function tancarComentaris() {
  document.getElementById('comentarisModalOverlay').classList.remove('show');
}

document.getElementById('comentarisModalClose').addEventListener('click', tancarComentaris);
document.getElementById('comentarisModalOverlay').addEventListener('click', (e) => {
  if (e.target.id === 'comentarisModalOverlay') tancarComentaris();
});

// ---------------------------------------------------------------
// EXPORTACIÓ DE PRE-MATRÍCULES
// ---------------------------------------------------------------
const EXPORT_COLS = [
  { label: 'Data', get: (m) => formatDataHora(m.data_matricula) },
  { label: 'Alumne', get: (m) => m.nom_complet || '' },
  { label: 'Email', get: (m) => m.email || '' },
  { label: 'Telèfon', get: (m) => m.telefon || '' },
  { label: 'Data naixement', get: (m) => dataCurta(m.data_naixement) },
  { label: 'Curs', get: (m) => m.curs_nom || '' },
  { label: 'Nivell', get: (m) => NIVELL_LABELS[m.nivell] || m.nivell || '' },
  { label: 'Preu', get: (m) => `${Number(m.preu).toFixed(2)} €` },
  { label: 'Curs acadèmic', get: (m) => m.curs_academic || '' },
  { label: 'Estat', get: (m) => m.estat || '' },
  { label: 'Comentaris', get: (m) => m.comentaris || '' },
];

function dataCurta(val) {
  if (!val) return '';
  const text = String(val);
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  return new Date(text).toLocaleDateString('ca-ES');
}

function dataFitxer() {
  return new Date().toLocaleDateString('sv-SE'); // AAAA-MM-DD en hora local
}

function comptarPreMatricules(n) {
  return `${n} pre-matrícula${n === 1 ? '' : 's'}`;
}

function actualitzarBotonsExport() {
  const desactivat = matriculesCache.length === 0;
  ['exportCsvBtn', 'exportExcelBtn', 'exportPdfBtn'].forEach((id) => {
    document.getElementById(id).disabled = desactivat;
  });
}

function escaparCsv(val, delimitador) {
  const text = val === null || val === undefined ? '' : String(val);
  return text.includes(delimitador) || text.includes('"') || /[\r\n]/.test(text)
    ? `"${text.replace(/"/g, '""')}"`
    : text;
}

function construirCsv(delimitador) {
  const linies = [EXPORT_COLS.map((col) => escaparCsv(col.label, delimitador)).join(delimitador)];
  matriculesCache.forEach((m) => {
    linies.push(EXPORT_COLS.map((col) => escaparCsv(col.get(m), delimitador)).join(delimitador));
  });
  return linies.join('\r\n');
}

function descarregarFitxer(contingut, nomFitxer) {
  const url = URL.createObjectURL(new Blob([contingut], { type: 'text/csv;charset=utf-8' }));
  const enllac = document.createElement('a');
  enllac.href = url;
  enllac.download = nomFitxer;
  document.body.appendChild(enllac);
  enllac.click();
  enllac.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportarCsv() {
  if (!matriculesCache.length) return;
  descarregarFitxer(construirCsv(','), `prematricules_${dataFitxer()}.csv`);
  mostrarToast(`Exportades ${comptarPreMatricules(matriculesCache.length)} en CSV.`);
}

function exportarExcel() {
  if (!matriculesCache.length) return;
  // BOM UTF-8 i delimitador ; perquè Excel detecti els accents i les columnes
  descarregarFitxer(`\uFEFF${construirCsv(';')}`, `prematricules_${dataFitxer()}_excel.csv`);
  mostrarToast(`Exportades ${comptarPreMatricules(matriculesCache.length)} per a Excel.`);
}

function textFiltresActius() {
  const estat = document.getElementById('filterEstat').value;
  const cursId = document.getElementById('filterCurs').value;
  const cerca = document.getElementById('filterCerca').value.trim();
  const curs = cursosCache.find((c) => String(c.id) === String(cursId));
  const parts = [];
  if (estat) parts.push(`Estat: ${estat}`);
  if (curs) parts.push(`Curs: ${curs.nom}`);
  if (cerca) parts.push(`Cerca: ${cerca}`);
  return parts.length ? parts.join(' · ') : 'Sense filtres (totes les pre-matrícules)';
}

function exportarPdf() {
  if (!matriculesCache.length) return;
  const capcaleres = EXPORT_COLS.map((col) => `<th>${escapeHtml(col.label)}</th>`).join('');
  const files = matriculesCache.map((m) => `
    <tr>${EXPORT_COLS.map((col) => `<td>${escapeHtml(String(col.get(m) ?? ''))}</td>`).join('')}</tr>
  `).join('');

  document.getElementById('printSheet').innerHTML = `
    <div class="print-head">
      <h1>Escola de Música del Palau</h1>
      <p>Llistat de pre-matrícules · Curs 2026-2027</p>
      <p class="print-meta">Generat el ${escapeHtml(formatDataHora(new Date().toISOString()))} · ${comptarPreMatricules(matriculesCache.length)}</p>
      <p class="print-meta">Filtres: ${escapeHtml(textFiltresActius())}</p>
    </div>
    <table class="print-table">
      <thead><tr>${capcaleres}</tr></thead>
      <tbody>${files}</tbody>
    </table>`;
  window.print();
}

document.getElementById('exportCsvBtn').addEventListener('click', exportarCsv);
document.getElementById('exportExcelBtn').addEventListener('click', exportarExcel);
document.getElementById('exportPdfBtn').addEventListener('click', exportarPdf);
window.addEventListener('afterprint', () => {
  document.getElementById('printSheet').innerHTML = '';
});

['filterEstat', 'filterCurs', 'filterCerca'].forEach((id) => {
  const el = document.getElementById(id);
  const evt = id === 'filterCerca' ? 'input' : 'change';
  el.addEventListener(evt, debounce(carregarMatricules, 300));
});

document.getElementById('refreshMatriculesBtn').addEventListener('click', () => {
  carregarMatricules();
  carregarStats();
});

function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ---------------------------------------------------------------
// GESTIÓ DE CURSOS
// ---------------------------------------------------------------
async function carregarCursosAdmin() {
  const tbody = document.getElementById('cursosBody');
  const filterCursSelect = document.getElementById('filterCurs');

  try {
    const cursos = await apiFetch('/admin/cursos');
    cursosCache = cursos;

    // Desplegable de filtre de matrícules
    const valorActual = filterCursSelect.value;
    filterCursSelect.innerHTML = '<option value="">Tots els cursos</option>';
    cursos.forEach((c) => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.nom;
      filterCursSelect.appendChild(opt);
    });
    filterCursSelect.value = valorActual;

    if (cursos.length === 0) {
      tbody.innerHTML = '<tr class="empty-row"><td colspan="7">Encara no hi ha cap curs creat.</td></tr>';
      return;
    }

    tbody.innerHTML = '';
    cursos.forEach((c) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td data-label="Curs"><span class="cell-value"><strong>${escapeHtml(c.nom)}</strong></span></td>
        <td data-label="Nivell"><span class="cell-value">${NIVELL_LABELS[c.nivell] || c.nivell}</span></td>
        <td data-label="Preu"><span class="cell-value">${Number(c.preu).toFixed(0)} €</span></td>
        <td data-label="Places"><span class="cell-value">${c.places_disponibles}/${c.places_totals}</span></td>
        <td data-label="Horari"><span class="cell-value">${escapeHtml(c.horari || '—')}</span></td>
        <td data-label="Estat"><span class="cell-value"><span class="badge ${c.actiu ? 'badge--confirmada' : 'badge--cancel'}">${c.actiu ? 'Actiu' : 'Inactiu'}</span></span></td>
        <td class="actions-cell" data-label="Accions"><span class="cell-value">
          <button class="icon-btn" type="button" data-edit-curs="${c.id}" title="Editar curs" aria-label="Editar curs">${ICON_EDIT}</button>
          <button class="icon-btn icon-btn--danger" type="button" data-delete-curs="${c.id}" title="Eliminar curs" aria-label="Eliminar curs">${ICON_DELETE}</button>
        </span></td>
      `;
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll('[data-edit-curs]').forEach((btn) => {
      btn.addEventListener('click', () => obrirModalCurs(btn.dataset.editCurs));
    });
    tbody.querySelectorAll('[data-delete-curs]').forEach((btn) => {
      btn.addEventListener('click', () => eliminarCurs(btn.dataset.deleteCurs));
    });
  } catch (err) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="7">Error carregant els cursos: ${escapeHtml(err.message)}</td></tr>`;
  }
}

function obrirModalCurs(id) {
  const overlay = document.getElementById('cursModalOverlay');
  const form = document.getElementById('cursForm');
  form.reset();

  if (id) {
    const curs = cursosCache.find((c) => String(c.id) === String(id));
    if (!curs) return;
    document.getElementById('cursModalTitle').textContent = 'Editar curs';
    document.getElementById('cursId').value = curs.id;
    document.getElementById('cursNom').value = curs.nom;
    document.getElementById('cursNivell').value = curs.nivell;
    document.getElementById('cursDescripcio').value = curs.descripcio || '';
    document.getElementById('cursPreu').value = curs.preu;
    document.getElementById('cursPlaces').value = curs.places_totals;
    document.getElementById('cursEdatMin').value = curs.edat_min ?? '';
    document.getElementById('cursEdatMax').value = curs.edat_max ?? '';
    document.getElementById('cursHorari').value = curs.horari || '';
    document.getElementById('cursActiu').checked = curs.actiu;
  } else {
    document.getElementById('cursModalTitle').textContent = 'Nou curs';
    document.getElementById('cursId').value = '';
    document.getElementById('cursActiu').checked = true;
  }

  overlay.classList.add('show');
}

function tancarModalCurs() {
  document.getElementById('cursModalOverlay').classList.remove('show');
}

document.getElementById('novCursBtn').addEventListener('click', () => obrirModalCurs(null));
document.getElementById('cursModalClose').addEventListener('click', tancarModalCurs);
document.getElementById('cursCancelBtn').addEventListener('click', tancarModalCurs);
document.getElementById('cursModalOverlay').addEventListener('click', (e) => {
  if (e.target.id === 'cursModalOverlay') tancarModalCurs();
});

document.getElementById('cursForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('cursId').value;
  const saveBtn = document.getElementById('cursSaveBtn');
  saveBtn.disabled = true;
  saveBtn.textContent = 'Desant…';

  const payload = {
    nom: document.getElementById('cursNom').value.trim(),
    nivell: document.getElementById('cursNivell').value,
    descripcio: document.getElementById('cursDescripcio').value.trim(),
    preu: parseFloat(document.getElementById('cursPreu').value),
    places_totals: parseInt(document.getElementById('cursPlaces').value, 10),
    edat_min: document.getElementById('cursEdatMin').value ? parseInt(document.getElementById('cursEdatMin').value, 10) : null,
    edat_max: document.getElementById('cursEdatMax').value ? parseInt(document.getElementById('cursEdatMax').value, 10) : null,
    horari: document.getElementById('cursHorari').value.trim(),
    actiu: document.getElementById('cursActiu').checked,
  };

  try {
    if (id) {
      await apiFetch(`/admin/cursos/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      mostrarToast('Curs actualitzat correctament.');
    } else {
      await apiFetch('/admin/cursos', { method: 'POST', body: JSON.stringify(payload) });
      mostrarToast('Curs creat correctament.');
    }
    tancarModalCurs();
    await Promise.all([carregarCursosAdmin(), carregarStats(), carregarMatricules()]);
  } catch (err) {
    mostrarToast(err.message, true);
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Desar';
  }
});

async function eliminarCurs(id) {
  if (!confirm('Segur que vols eliminar aquest curs?')) return;
  try {
    await apiFetch(`/admin/cursos/${id}`, { method: 'DELETE' });
    mostrarToast('Curs eliminat.');
    await Promise.all([carregarCursosAdmin(), carregarStats()]);
  } catch (err) {
    mostrarToast(err.message, true);
  }
}

// ---------------------------------------------------------------
// Arrencada
// ---------------------------------------------------------------
comprovarSessio();
