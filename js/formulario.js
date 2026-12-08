/* Registration form (inscripcion/ page only). Needs config.js and comun.js. */
const form = $('#form');
const listaNinos = $('#ninos');
const tpl = $('#tpl-nino');
const btnAnadir = $('#anadir');
const avisoError = $('#aviso-error');

if (modoPrueba) $('#modo-prueba').hidden = false;

/* ---------- Niños (añadir / quitar) ---------- */
function grupoDe(edad) { return edad <= 9 ? 'Grupo de 6 a 9 años' : 'Grupo de 10 a 13 años'; }

function renumerar() {
  const bloques = listaNinos.querySelectorAll('.nino');
  bloques.forEach((b, i) => {
    b.querySelector('.num').textContent = i + 1;
    b.querySelector('.quitar').hidden = bloques.length === 1;
    b.querySelectorAll('[data-k]').forEach(c => {
      const id = `nino${i}-${c.dataset.k}`;
      c.id = id;
      c.closest('.campo').querySelector('label').htmlFor = id;
    });
  });
  btnAnadir.hidden = bloques.length >= MAX_NINOS;
}

function anadirNino() {
  const nodo = tpl.content.firstElementChild.cloneNode(true);
  const edad = nodo.querySelector('[data-k=edad]');
  const grupo = nodo.querySelector('.grupo-auto');
  edad.addEventListener('change', () => { grupo.textContent = edad.value ? '→ ' + grupoDe(+edad.value) : ''; });
  nodo.querySelector('.quitar').addEventListener('click', () => { nodo.remove(); renumerar(); });
  listaNinos.appendChild(nodo);
  renumerar();
  return nodo;
}
btnAnadir.addEventListener('click', () => anadirNino().querySelector('input').focus());
anadirNino();

/* ---------- Pueblo «otro» ---------- */
const selPueblo = $('#pueblo');
selPueblo.addEventListener('change', () => {
  const otro = selPueblo.value === 'otro';
  $('#campo-otro').hidden = !otro;
  $('#pueblo-otro').required = otro;
});

/* ---------- Validación ---------- */
function telefonoValido(t) {
  const d = t.replace(/[^\d]/g, '');
  return /^[6-9]\d{8}$/.test(d) || /^34[6-9]\d{8}$/.test(d);
}

function validar() {
  let primero = null;
  const marcar = (contenedor, ok) => {
    contenedor.classList.toggle('invalido', !ok);
    if (!ok && !primero) primero = contenedor;
  };
  listaNinos.querySelectorAll('.nino').forEach(n => {
    n.querySelectorAll('[required]').forEach(c => marcar(c.closest('.campo'), c.value.trim().length >= (c.tagName === 'SELECT' ? 1 : 3)));
  });
  marcar($('#padre-nombre').closest('.campo'), $('#padre-nombre').value.trim().length >= 3);
  marcar($('#telefono').closest('.campo'), telefonoValido($('#telefono').value));
  marcar(selPueblo.closest('.campo'), !!selPueblo.value);
  if (selPueblo.value === 'otro') marcar($('#campo-otro'), $('#pueblo-otro').value.trim().length >= 2);
  marcar($('#check-autorizacion'), $('#autorizacion').checked);
  marcar($('#bloque-imagen'), !!form.querySelector('input[name=imagen]:checked'));
  marcar($('#check-privacidad'), $('#privacidad').checked);
  return primero;
}

form.addEventListener('input', e => {
  const c = e.target.closest('.campo, .check, .imagen-bloque');
  if (c && c.classList.contains('invalido')) c.classList.remove('invalido');
});
form.addEventListener('change', e => {
  const c = e.target.closest('.campo, .check, .imagen-bloque');
  if (c && c.classList.contains('invalido')) c.classList.remove('invalido');
});

/* ---------- Envío ---------- */
function datos() {
  return {
    ninos: [...listaNinos.querySelectorAll('.nino')].map(n => ({
      nombre: n.querySelector('[data-k=nombre]').value.trim(),
      edad: +n.querySelector('[data-k=edad]').value,
      alergias: n.querySelector('[data-k=alergias]').value.trim()
    })),
    padreNombre: $('#padre-nombre').value.trim(),
    telefono: $('#telefono').value.trim(),
    pueblo: selPueblo.value === 'otro' ? $('#pueblo-otro').value.trim() : selPueblo.value,
    autorizacion: $('#autorizacion').checked,
    imagen: form.querySelector('input[name=imagen]:checked')?.value || '',
    privacidad: $('#privacidad').checked,
    web: $('#web').value
  };
}

function simular(d) {
  // Modo prueba: imita la respuesta del servidor sin guardar nada.
  return new Promise(res => setTimeout(() => res({
    ok: true, demo: true,
    resultados: d.ninos.map(n => ({ nombre: n.nombre, edad: n.edad, estado: 'Confirmada', grupo: n.edad <= 9 ? '6–9 años' : '10–13 años' }))
  }), 600));
}

function mostrarResultado(r) {
  const ul = $('#resultado-lista');
  ul.replaceChildren();
  r.resultados.forEach(x => {
    const li = document.createElement('li');
    const b = document.createElement('b');
    b.textContent = `${x.nombre} · ${x.edad} años`;
    li.appendChild(b);
    if (x.estado === 'Confirmada') {
      li.append(`✅ Plaza confirmada · Grupo de ${x.grupo}`);
    } else {
      li.className = 'espera';
      li.append(`⏳ Lista de espera${x.posicion ? ' nº ' + x.posicion : ''}. Te llamaremos si se libera una plaza.`);
    }
    if (x.yaInscrito) li.append(' (ya estaba inscrito)');
    ul.appendChild(li);
  });
  form.hidden = true;
  $('#resultado').hidden = false;
  $('#resultado').focus();
  $('#inscripcion').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const MENSAJES = {
  cerrado: 'Las inscripciones ya están cerradas.',
  red: 'No hemos podido enviar la inscripción. Revisa tu conexión e inténtalo de nuevo. Si sigue fallando, llámanos.'
};

form.addEventListener('submit', async e => {
  e.preventDefault();
  avisoError.hidden = true;
  const fallo = validar();
  if (fallo) {
    avisoError.textContent = 'Revisa los campos marcados en rojo.';
    avisoError.hidden = false;
    fallo.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const f = fallo.querySelector('input, select, textarea'); if (f) setTimeout(() => f.focus({ preventScroll: true }), 300);
    return;
  }
  const btn = $('#enviar');
  btn.disabled = true; btn.textContent = 'Enviando…';
  try {
    const d = datos();
    let r;
    if (modoPrueba) r = await simular(d);
    else {
      // text/plain evita la petición previa CORS que Apps Script no admite.
      const resp = await fetch(ENDPOINT, { method: 'POST', body: JSON.stringify(d) });
      r = await resp.json();
    }
    if (!r.ok) throw new Error(r.error || 'red');
    mostrarResultado(r);
    if (r.estado) pintarPlazas(r.estado);
  } catch (err) {
    avisoError.textContent = MENSAJES[err.message] || (err.message && err.message !== 'red' && !/fetch|JSON|network/i.test(err.message) ? err.message : MENSAJES.red);
    avisoError.hidden = false;
  } finally {
    btn.disabled = false; btn.textContent = 'Enviar inscripción';
  }
});

$('#otra').addEventListener('click', () => {
  form.reset();
  listaNinos.replaceChildren();
  anadirNino();
  $('#campo-otro').hidden = true;
  $('#resultado').hidden = true;
  form.hidden = false;
  $('#inscripcion').scrollIntoView({ behavior: 'smooth', block: 'start' });
});
