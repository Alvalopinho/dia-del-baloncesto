/* Registration form (inscripcion/ page only). Needs config.js and comun.js. */
const form = $('#form');
const listaNinos = $('#ninos');
const tpl = $('#tpl-nino');
const btnAnadir = $('#anadir');
const avisoError = $('#aviso-error');

if (modoPrueba) $('#modo-prueba').hidden = false;

/* ---------- Niños (añadir / quitar) ---------- */
function grupoDe(edad) { return edad <= 9 ? 'Grupo de 6 a 9 años' : 'Grupo de 10 a 13 años'; }

// Age on the day of the event (2 January 2027) from a YYYY-MM-DD birth date.
function edadEl2Enero(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!m) return null;
  const [y, mes, dia] = [+m[1], +m[2], +m[3]];
  return 2027 - y - ((mes > 1 || (mes === 1 && dia > 2)) ? 1 : 0);
}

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
  const nacimiento = nodo.querySelector('[data-k=nacimiento]');
  const grupo = nodo.querySelector('.grupo-auto');
  nacimiento.addEventListener('change', () => {
    const e = edadEl2Enero(nacimiento.value);
    grupo.textContent = e >= 6 && e <= 13 ? `→ ${e} años el 2 de enero · ${grupoDe(e)}` : '';
  });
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
  const largo = (el, min) => el.value.trim().length >= min;
  listaNinos.querySelectorAll('.nino').forEach(n => {
    const c = k => n.querySelector(`[data-k=${k}]`);
    marcar(c('nombre').closest('.campo'), largo(c('nombre'), 2));
    marcar(c('apellidos').closest('.campo'), largo(c('apellidos'), 2));
    const e = edadEl2Enero(c('nacimiento').value);
    marcar(c('nacimiento').closest('.campo'), e !== null && e >= 6 && e <= 13);
  });
  marcar($('#resp-relacion').closest('.campo'), !!$('#resp-relacion').value);
  marcar($('#resp-nombre').closest('.campo'), largo($('#resp-nombre'), 2));
  marcar($('#resp-apellidos').closest('.campo'), largo($('#resp-apellidos'), 2));
  marcar($('#telefono').closest('.campo'), telefonoValido($('#telefono').value));
  marcar($('#direccion').closest('.campo'), largo($('#direccion'), 5));
  marcar($('#cp').closest('.campo'), /^\d{5}$/.test($('#cp').value.trim()));
  marcar(selPueblo.closest('.campo'), !!selPueblo.value);
  if (selPueblo.value === 'otro') marcar($('#campo-otro'), $('#pueblo-otro').value.trim().length >= 2);
  marcar($('#provincia').closest('.campo'), largo($('#provincia'), 2));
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
      apellidos: n.querySelector('[data-k=apellidos]').value.trim(),
      nacimiento: n.querySelector('[data-k=nacimiento]').value,
      alergias: n.querySelector('[data-k=alergias]').value.trim()
    })),
    relacion: $('#resp-relacion').value,
    respNombre: $('#resp-nombre').value.trim(),
    respApellidos: $('#resp-apellidos').value.trim(),
    telefono: $('#telefono').value.trim(),
    otroResponsable: $('#otro-resp').value.trim(),
    direccion: $('#direccion').value.trim(),
    cp: $('#cp').value.trim(),
    localidad: selPueblo.value === 'otro' ? $('#pueblo-otro').value.trim() : selPueblo.value,
    provincia: $('#provincia').value.trim(),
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
    resultados: d.ninos.map(n => {
      const edad = edadEl2Enero(n.nacimiento);
      return { nombre: `${n.nombre} ${n.apellidos}`, edad, estado: 'Confirmada', grupo: edad <= 9 ? '6–9 años' : '10–13 años' };
    })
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
