/* Shared by both pages: closing date, remaining places, test mode. */
const $ = (s, r = document) => r.querySelector(s);
const modoPrueba = !ENDPOINT;

function marcarCerrado() {
  document.querySelectorAll('[data-apuntate]').forEach(b => { b.textContent = 'Inscripciones cerradas'; });
  const cerrado = $('#cerrado'), caja = $('#caja-formulario');
  if (cerrado) cerrado.hidden = false;
  if (caja) caja.hidden = true;
}
if (new Date() > CIERRE) marcarCerrado();

function pintarPlazas(info) {
  if (!info || typeof info.libres !== 'number') return;
  // Once registrations are closed, never advertise free places or an open waiting list.
  const cerrado = new Date() > CIERRE || info.abierto === false;
  const txt = cerrado ? 'Plazas completas'
    : info.libres > 0
      ? (info.libres === 1 ? '¡Queda 1 plaza!' : `Quedan ${info.libres} plazas`)
      : 'Plazas completas · lista de espera abierta';
  document.querySelectorAll('[data-plazas]').forEach(el => { el.textContent = txt; el.hidden = false; });
  if (info.abierto === false) marcarCerrado();
}
if (!modoPrueba) {
  fetch(ENDPOINT).then(r => r.json()).then(pintarPlazas).catch(() => {});
}
