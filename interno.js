/* ═══════════════════════════════════════════════════════════
   Piezas compartidas por las vistas internas (coordinador y Admin)

   La ficha de una cita (estado, nota, cambiar, cancelar), el
   selector para moverla y la tabla de citas agrupada por día. Las
   dos vistas las usan igual; lo único que cambia es quién firma
   en el historial.
   ═══════════════════════════════════════════════════════════ */
'use strict';

const Interno = (() => {
  const { esc } = UI;
  const ICONO = {
    presencial: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    linea: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6" width="13" height="12" rx="2.5"/><path d="M15.5 10.5 21 7.5v9l-5.5-3"/></svg>',
  };
  const modalidad = m => '<span class="mod">' + ICONO[m] + Agenda.MODALIDADES[m] + '</span>';
  const insignia = e => '<span class="insignia e-' + e + '">' + Agenda.ESTADOS[e] + '</span>';
  const resultado = r => '<span class="insignia r-' + r + '">' + Agenda.RESULTADOS[r] + '</span>';
  const tel = t => String(t || '').replace(/\D/g, '');

  /* ── Tabla de citas, agrupada por día ──────────────────── */
  function tabla(citas, datos, op = {}) {
    if (!citas.length) return '<div class="vacio"><b>' + (op.vacio || 'No hay citas.') + '</b></div>';
    const hoy = Agenda.hoy();
    const porDia = {};
    citas.forEach(c => (porDia[c.fecha] = porDia[c.fecha] || []).push(c));
    const fechas = Object.keys(porDia).sort();
    if (op.descendente) fechas.reverse();
    const cols = op.conCoordinador ? 6 : 5;
    return '<div class="tabla-caja"><table class="tabla"><thead><tr><th>Hora</th><th>Prospecto</th><th>Carrera</th>' +
      (op.conCoordinador ? '<th>Coordinador</th>' : '') + '<th>Modalidad</th><th>Estado</th></tr></thead><tbody>' +
      fechas.map(f => {
        const etiqueta = (f === hoy ? 'Hoy · ' : f === Agenda.sumar(hoy, 1) ? 'Mañana · ' : '') + Agenda.mayus(Agenda.fechaLarga(f));
        return '<tr class="dia-grupo' + (f === hoy ? ' hoy-grupo' : '') + '"><td colspan="' + cols + '">' + etiqueta + '</td></tr>' +
          porDia[f].sort((a, b) => a.hora.localeCompare(b.hora)).map(c => {
            const carrera = datos.carreras.find(x => x.id === c.carrera) || { nombre: '—' };
            const co = datos.coordinadores.find(x => x.id === c.coordinador);
            return '<tr data-cita="' + c.id + '"><td><b>' + Agenda.horaBonita(c.hora) + '</b></td>' +
              '<td><b>' + esc(c.nombre) + '</b><span class="meta">' + esc(c.matricula) + '</span></td>' +
              '<td>' + esc(carrera.nombre) + '</td>' +
              (op.conCoordinador ? '<td>' + esc(co ? co.nombre : '—') + '</td>' : '') +
              '<td>' + modalidad(c.modalidad) + '</td><td>' + insignia(c.estado) +
              (c.resultado ? ' ' + resultado(c.resultado) : '') +
              (c.estado === 'agendada' && c.avisada ? ' <span class="insignia e-realizada" title="Se avisó por correo">✉ Avisada</span>' : '') + '</td></tr>';
          }).join('');
      }).join('') + '</tbody></table></div>';
  }

  /* ── Avisar de una cita por correo ─────────────────────────
     Mientras no haya correos automáticos, Admisiones avisa desde su
     Outlook: un solo correo para el prospecto con copia al
     coordinador, ya escrito. Al abrirlo se marca la cita como
     «avisada» (si se mueve, la marca se quita y hay que avisar otra vez). */
  function correoCita(c, datos) {
    const co = datos.coordinadores.find(x => x.id === c.coordinador) || {};
    const carrera = datos.carreras.find(x => x.id === c.carrera) || { nombre: '' };
    const pila = Agenda.pila(c.nombre);
    const enLinea = c.modalidad === 'linea';
    const ligaOk = Agenda.ligaValida(co.liga) === 'ok';
    const cuando = Agenda.mayus(Agenda.fechaLarga(c.fecha)) + ', de ' + Agenda.horaBonita(c.hora) + ' a ' + Agenda.horaBonita(Agenda.horaFin(c.hora, c.duracion));
    const asunto = 'Tu entrevista de admisión: ' + Agenda.fechaCorta(c.fecha) + ', ' + Agenda.horaBonita(c.hora);
    const cuerpo = [(pila ? 'Hola, ' + pila + ':' : 'Hola:'), '',
      'Te confirmamos tu entrevista de admisión para ' + carrera.nombre + '.', '',
      'Cuándo: ' + cuando,
      'Con: ' + Agenda.nombreCompleto(co),
      enLinea ? 'En línea: ' + (ligaOk ? co.liga : 'tu coordinador te mandará la liga de la videollamada')
              : 'Dónde: ' + (co.oficina || 'IBERO Tijuana') + '. Llega 10 minutos antes y pregunta en recepción por la coordinación.',
      enLinea ? 'Conéctate 5 minutos antes desde un lugar tranquilo, con cámara y audífonos.' : '', '',
      'Si necesitas cambiarla o cancelarla, entra con tu matrícula y tu correo a:',
      new URL('index.html', location.href).href.replace(/index\.html$/, ''), '',
      (co.nombre ? co.nombre.split(' ')[0] + ', te' : 'Te') + ' copiamos para que tengas el registro de esta entrevista.', '',
      'Admisiones · IBERO Tijuana'].filter((x, i, a) => !(x === '' && a[i - 1] === '')).join('\n');
    const q = 'subject=' + encodeURIComponent(asunto) + '&body=' + encodeURIComponent(cuerpo);
    return {
      outlook: 'mailto:' + c.correo + '?' + (co.correo ? 'cc=' + encodeURIComponent(co.correo) + '&' : '') + q,
      web: 'https://outlook.office.com/mail/deeplink/compose?to=' + encodeURIComponent(c.correo) +
        (co.correo ? '&cc=' + encodeURIComponent(co.correo) : '') + '&' + q,
      para: c.correo, copia: co.correo || '',
    };
  }
  async function avisar(c, datos, alCambiar) {
    const m = correoCita(c, datos);
    UI.abrir(m.outlook);
    try { await Almacen.actualizarCita(c.id, { avisada: true }); } catch (e) { UI.aviso(e.message, 'error'); }
    alCambiar && alCambiar();
    return m;
  }
  /* Todas las citas próximas, las que faltan por avisar arriba. */
  async function avisarCitas(alCambiar) {
    const datos = await Almacen.cargar();
    const hoy = Agenda.hoy();
    const pintar = () => {
      const lista = datos.citas.filter(c => c.estado === 'agendada' && c.fecha >= hoy)
        .sort((a, b) => (!!a.avisada - !!b.avisada) || (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
      const faltan = lista.filter(c => !c.avisada).length;
      return '<p class="meta" style="margin-top:-6px">' + (faltan ? '<b>' + faltan + (faltan === 1 ? ' cita falta' : ' citas faltan') + ' por avisar.</b> '
          : '<b>Todas avisadas.</b> ') + '«Abrir en Outlook» arma el correo para el prospecto con copia a su coordinador; ' +
        '«Ya avisé» sólo la marca, por si avisaste por teléfono o WhatsApp.</p>' +
        (faltan > 1 ? '<div><button class="btn fantasma chico" data-marcar-todas>Marcar las ' + faltan + ' como avisadas</button></div>' : '') +
        (lista.length ? '<div style="display:grid;gap:8px">' + lista.map(c => {
          const co = datos.coordinadores.find(x => x.id === c.coordinador) || {};
          return '<div class="fila-aviso' + (c.avisada ? ' avisada' : '') + '"><span><b>' + esc(Agenda.mayus(Agenda.fechaCorta(c.fecha))) + ', ' + Agenda.horaBonita(c.hora) +
            '</b> · ' + esc(c.nombre) + '<span class="meta" style="display:block">' + esc(co.nombre || '—') + ' · ' + Agenda.MODALIDADES[c.modalidad] +
            (c.avisada ? ' · avisada el ' + new Date(c.avisada).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }) : '') + '</span></span>' +
            '<span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">' +
            (c.avisada
              ? '<button class="btn fantasma chico" data-marca="' + c.id + '" data-si="">Quitar marca</button>' +
                '<button class="btn chico" data-avisar="' + c.id + '">Avisar otra vez</button>'
              : '<button class="btn fantasma chico" data-marca="' + c.id + '" data-si="1">Ya avisé</button>' +
                '<button class="btn chico primario" data-avisar="' + c.id + '">✉ Abrir en Outlook</button>') +
            '</span></div>';
        }).join('') + '</div>' : '<div class="vacio"><b>No hay citas próximas.</b></div>') +
        '<p class="meta">¿No se abrió Outlook? En la ficha de cada cita está la opción de Outlook en el navegador.</p>';
    };
    const v = UI.ventana('Avisar citas', pintar(), { ancha: true, sinFoco: true });
    const repintar = () => { v.querySelector('.cuerpo').innerHTML = pintar(); alCambiar && alCambiar(true); };
    v.addEventListener('click', async e => {
      const b = e.target.closest('[data-avisar],[data-marca],[data-marcar-todas]');
      if (!b) return;
      b.disabled = true;
      try {
        if (b.dataset.avisar) {
          const c = datos.citas.find(x => x.id === b.dataset.avisar);
          await avisar(c, datos);
          c.avisada = new Date().toISOString();
        } else if (b.dataset.marca) {
          const c = datos.citas.find(x => x.id === b.dataset.marca);
          const si = !!b.dataset.si;
          await Almacen.actualizarCita(c.id, { avisada: si });
          if (si) c.avisada = new Date().toISOString(); else delete c.avisada;
        } else {
          const pend = datos.citas.filter(c => c.estado === 'agendada' && c.fecha >= hoy && !c.avisada);
          if (!confirm('¿Marcar las ' + pend.length + ' citas pendientes como avisadas? Hazlo sólo si ya les avisaste por otro medio.')) { b.disabled = false; return; }
          for (const c of pend) { await Almacen.actualizarCita(c.id, { avisada: true }); c.avisada = new Date().toISOString(); }
          UI.aviso(pend.length + ' citas marcadas como avisadas.', 'ok');
        }
      } catch (err) { UI.aviso(err.message, 'error'); }
      repintar();
    });
  }

  /* ── Ficha de una cita ─────────────────────────────────── */
  async function ficha(id, quien, alCambiar) {
    const datos = await Almacen.cargar();
    const c = datos.citas.find(x => x.id === id);
    if (!c) return UI.aviso('Esa cita ya no existe.', 'error');
    const co = datos.coordinadores.find(x => x.id === c.coordinador);
    const carrera = datos.carreras.find(x => x.id === c.carrera) || { nombre: '—' };
    const s = datos.solicitantes.find(x => x.matricula === c.matricula) || {};
    const v = UI.ventana(c.nombre,
      '<div class="detalle"><dl>' +
      '<dt>Cuándo</dt><dd>' + esc(Agenda.mayus(Agenda.fechaLarga(c.fecha))) + ', ' + Agenda.horaBonita(c.hora) + ' (' + c.duracion + ' min)</dd>' +
      '<dt>Modalidad</dt><dd>' + modalidad(c.modalidad) + '</dd>' +
      (c.modalidad === 'linea' ? '<dt>Videollamada</dt><dd>' + (co && Agenda.ligaValida(co.liga) === 'ok'
        ? '<a href="' + esc(co.liga) + '" target="_blank" rel="noopener">Entrar a la reunión</a>'
        : '<span style="color:var(--peligro)">Sin liga válida: mándale al prospecto cómo conectarse</span>') + '</dd>' : '') +
      '<dt>Carrera</dt><dd>' + esc(carrera.nombre) + '</dd>' +
      '<dt>Coordinador</dt><dd>' + esc(Agenda.nombreCompleto(co)) + '</dd>' +
      '<dt>Matrícula</dt><dd>' + esc(c.matricula) + (s.ciclo ? ' · ' + esc(s.ciclo) : '') + '</dd>' +
      (s.resultado ? '<dt>Examen</dt><dd>' + esc(s.resultado) + (s.promedio ? ' · promedio: ' + esc(s.promedio) : '') +
        (s.habilitadoPor ? '<br><span class="meta">Habilitado por ' + esc(s.habilitadoPor) + '</span>' : '') + '</dd>' : '') +
      (s.escuela ? '<dt>Procedencia</dt><dd>' + esc(s.escuela) + '</dd>' : '') +
      (s.observaciones ? '<dt>Admisiones</dt><dd>' + esc(s.observaciones) + '</dd>' : '') +
      '<dt>Correo</dt><dd><a href="mailto:' + esc(c.correo) + '">' + esc(c.correo) + '</a></dd>' +
      '<dt>Celular</dt><dd>' + esc(c.telefono) + (tel(c.telefono) ? ' · <a href="https://wa.me/52' + tel(c.telefono).slice(-10) + '" target="_blank" rel="noopener">WhatsApp</a>' : '') + '</dd>' +
      '<dt>Número</dt><dd>' + esc(c.id) + '</dd>' +
      '</dl></div>' +
      '<div class="campo"><span>¿Cómo fue?</span><div class="botones-estado">' +
      ['agendada', 'realizada', 'no_asistio'].map(e => '<button class="btn chico insignia e-' + e + (c.estado === e ? ' activo' : '') +
        '" data-estado="' + e + '">' + Agenda.ESTADOS[e] + '</button>').join('') +
      (c.estado === 'cancelada' ? insignia('cancelada') : '') + '</div></div>' +
      '<div class="campo"><span>Resultado de la entrevista <em>(lo que va al Excel de Admisiones)</em></span><div class="botones-estado">' +
      ['admitido', 'no_admitido'].map(r => '<button class="btn chico insignia r-' + r + (c.resultado === r ? ' activo' : '') +
        '" data-resultado="' + r + '">' + Agenda.RESULTADOS[r] + '</button>').join('') + '</div></div>' +
      '<label class="campo"><span>Nota de la entrevista <em>(sólo la ven coordinación y Admisiones)</em></span>' +
      '<textarea name="nota" placeholder="Impresiones, acuerdos, lo que haga falta recordar">' + esc(c.nota) + '</textarea></label>' +
      '<details><summary class="meta" style="cursor:pointer">Corregir datos de contacto</summary>' +
      '<div class="fila-campos" style="margin-top:12px">' +
      '<label class="campo"><span>Celular</span><input type="tel" name="telefono" value="' + esc(c.telefono) + '"></label>' +
      '<label class="campo"><span>Correo</span><input type="email" name="correo" value="' + esc(c.correo) + '"></label>' +
      '</div><p class="meta" style="margin-top:8px">Nombre y matrícula vienen del Excel de Admisiones; se corrigen allá.</p></details>' +
      '<details><summary class="meta" style="cursor:pointer">Historial</summary><ul class="historial" style="margin-top:8px">' +
      (c.historial || []).map(h => '<li>' + new Date(h.cuando).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) +
        ' · <b>' + esc(h.quien) + '</b> · ' + esc(h.que) + '</li>').join('') + '</ul></details>' +
      (puedeAvisar() && c.estado === 'agendada' ? '<div class="campo"><span>Avisar de la cita <em>(correo al prospecto con copia a ' +
        esc(co ? co.nombre.split(' ')[0] : 'su coordinador') + ')</em></span><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
        '<button class="btn primario chico" data-avisar-ficha>✉ Abrir en Outlook</button>' +
        '<a class="btn fantasma chico" data-avisar-web target="_blank" rel="noopener" href="' + esc(correoCita(c, datos).web) + '">Outlook en el navegador</a>' +
        (c.avisada
          ? '<span class="meta">Avisada el ' + new Date(c.avisada).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }) + '</span>' +
            '<button class="btn fantasma chico" data-marca-ficha="">Quitar marca</button>'
          : '<button class="btn fantasma chico" data-marca-ficha="1">Ya avisé</button>') +
        '</div></div>' : '') +
      '<div class="pie">' +
      (c.estado !== 'cancelada' ? '<button class="btn peligro chico" data-cancelar>Cancelar cita</button>' : '') +
      '<button class="btn chico" data-mover>' + (c.estado === 'cancelada' ? 'Reagendar' : 'Cambiar horario') + '</button>' +
      (s.matricula && Almacen.sesion && (Almacen.sesion() || {}).rol === 'admin'
        ? '<button class="btn fantasma chico" data-sol-ficha title="Corregir sus datos o ponerle una situación a mano">Datos y situación</button>' : '') +
      '<span style="flex:1"></span><button class="btn primario" data-guardar>Guardar</button></div>', { sinFoco: true });
    const solF = v.querySelector('[data-sol-ficha]');
    if (solF) solF.onclick = () => fichaSolicitante(c.matricula, quien, alCambiar);

    const avF = v.querySelector('[data-avisar-ficha]');
    if (avF) avF.onclick = async () => { await avisar(c, datos); UI.aviso('Se abrió Outlook. Cita marcada como avisada.', 'ok'); alCambiar && alCambiar(); };
    const mF = v.querySelector('[data-marca-ficha]');
    if (mF) mF.onclick = async () => {
      const si = !!mF.dataset.marcaFicha;
      try {
        await Almacen.actualizarCita(c.id, { avisada: si });
        UI.aviso(si ? 'Marcada como avisada.' : 'Se quitó la marca de avisada.', 'ok');
        ficha(id, quien, alCambiar); alCambiar && alCambiar();
      } catch (e) { UI.aviso(e.message, 'error'); }
    };
    const avW = v.querySelector('[data-avisar-web]');
    if (avW) avW.addEventListener('click', () => { Almacen.actualizarCita(c.id, { avisada: true }).then(() => alCambiar && alCambiar()); });
    let estado = c.estado, res = c.resultado || '';
    v.querySelectorAll('[data-estado]').forEach(b => b.onclick = () => {
      estado = b.dataset.estado;
      v.querySelectorAll('[data-estado]').forEach(x => x.classList.toggle('activo', x === b));
    });
    /* el resultado implica que la entrevista se hizo; tocar el activo lo quita */
    v.querySelectorAll('[data-resultado]').forEach(b => b.onclick = () => {
      res = res === b.dataset.resultado ? '' : b.dataset.resultado;
      v.querySelectorAll('[data-resultado]').forEach(x => x.classList.toggle('activo', x.dataset.resultado === res));
      if (res && estado !== 'cancelada') v.querySelector('[data-estado=realizada]').click();
    });
    v.querySelector('[data-guardar]').onclick = async () => {
      const campo = n => v.querySelector('[name=' + n + ']').value.trim();
      const cambios = { nota: campo('nota'), resultado: res };
      if (estado !== c.estado && c.estado !== 'cancelada') cambios.estado = estado;
      ['telefono', 'correo'].forEach(n => {
        const val = n === 'correo' ? campo(n).toLowerCase() : campo(n);
        if (val && val !== c[n]) cambios[n] = val;
      });
      await Almacen.actualizarCita(c.id, cambios, quien);
      UI.cerrarVentana(); UI.aviso('Guardado.', 'ok');
      alCambiar && alCambiar();
    };
    const cancelar = v.querySelector('[data-cancelar]');
    if (cancelar) cancelar.onclick = () => {
      const w = UI.ventana('¿Cancelar la cita de ' + c.nombre.split(' ')[0] + '?',
        '<p>El horario se libera para otro prospecto. Avísale a ' + esc(c.nombre.split(' ')[0]) + ' por correo o WhatsApp.</p>' +
        '<label class="campo"><span>Motivo <em>(opcional, queda en el historial)</em></span><input type="text" name="motivo"></label>' +
        '<div class="pie"><button class="btn fantasma" data-no>No</button><button class="btn primario" data-si>Sí, cancelar</button></div>');
      w.querySelector('[data-no]').onclick = () => ficha(id, quien, alCambiar);
      w.querySelector('[data-si]').onclick = async () => {
        await Almacen.cancelarCita(c.id, quien, w.querySelector('[name=motivo]').value.trim());
        UI.cerrarVentana(); UI.aviso('Cita cancelada.');
        alCambiar && alCambiar();
      };
    };
    v.querySelector('[data-mover]').onclick = () => mover(c, quien, alCambiar);
  }

  /* ── Ficha de un solicitante SIN cita (Admisiones) ─────────
     Antes la fila de quien no tenía cita no abría nada: no había
     cómo corregirle el correo, el resultado o la licenciatura, ni
     cómo agendarle. Lo editado aquí gana sobre el Excel al volver a
     cargarlo; «Volver a lo del Excel» lo deshace campo por campo. */
  const RESULTADOS_EXCEL = ['Aprobado', 'Pase directo', 'A consideración del coordinador', 'No aprobado', 'Pendiente'];

  /* Situación puesta a mano: lo que pasó fuera de la plataforma.
     Mientras tenga una, el prospecto ya no puede agendar. */
  const SITUACIONES = {
    entrevistado: 'Entrevista realizada fuera de la agenda',
    no_continua:  'No continúa en el proceso (decisión de coordinación)',
    declino:      'Declinó continuar con el proceso',
    pospone:      'Pospone su ingreso a otro ciclo',
  };
  const RESULTADO_MANUAL = { pendiente: 'Pendiente de resultado', admitido: 'Admitido', no_admitido: 'No admitido' };
  /* [clave de filtro, texto corto, clase de color] para la tabla */
  function situacionManual(s) {
    const x = s && s.situacion;
    if (!x || !x.estado) return null;
    if (x.estado === 'entrevistado') {
      const r = x.resultado || 'pendiente';
      return ['realizada', r === 'pendiente' ? 'Entrevistado · pendiente de resultado' : RESULTADO_MANUAL[r],
              r === 'admitido' ? 'r-admitido' : r === 'no_admitido' ? 'r-no_admitido' : 'e-realizada'];
    }
    return ['cerrado', { no_continua: 'No continúa (coordinación)', declino: 'Declinó el proceso', pospone: 'Pospone a otro ciclo' }[x.estado] || x.estado, 'e-cancelada'];
  }
  const ETIQUETA_CAMPO = { nombre: 'Nombre', correo: 'Correo', telefono: 'Celular', licenciatura: 'Licenciatura',
                           resultado: 'Resultado del examen', observaciones: 'Observaciones' };
  async function fichaSolicitante(matricula, quien, alCambiar) {
    const datos = await Almacen.cargar();
    const s = datos.solicitantes.find(x => x.matricula === matricula);
    if (!s) return UI.aviso('Ese solicitante ya no está en la lista.', 'error');
    const manual = s.manual || {}, excel = s.excel || {};
    const nota = k => k in manual
      ? '<em class="editado-a-mano">editado a mano · el Excel dice «' + esc(excel[k] || 'vacío') + '» · ' +
        '<a href="#" data-volver="' + k + '">volver a lo del Excel</a></em>' : '';
    const lics = [...new Set(datos.carreras.map(c => c.nombre))].sort((a, b) => a.localeCompare(b, 'es'));
    if (s.licenciatura && !lics.includes(s.licenciatura)) lics.unshift(s.licenciatura);
    const ress = RESULTADOS_EXCEL.slice();
    if (s.resultado && !ress.some(r => norm(r) === norm(s.resultado))) ress.unshift(s.resultado);
    const car = datos.carreras.find(c => norm(c.nombre) === norm(s.licenciatura));
    const co = car && datos.coordinadores.find(x => x.id === car.coordinador);
    const per = Agenda.permiso(s);
    const hoy = Agenda.hoy();
    const suCita = datos.citas.filter(c => c.matricula === s.matricula && c.estado !== 'cancelada')
      .sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora))[0];
    const sit = s.situacion || {};
    /* Otra entrevista con otra área (sólo Admisiones la da) */
    const otraCa = Agenda.otraCarrera(s, datos);
    const otraGastada = s.otra && s.otra.carrera && !otraCa && datos.carreras.find(c => c.id === s.otra.carrera);
    const vigente = suCita && suCita.estado === 'agendada' && suCita.fecha >= hoy;
    const puedeAgendar = (per === 'ok' || !!otraCa) && !vigente;
    const bloqueOtra = !puedeAvisar() ? '' :
      '<div class="tarjeta situacion-manual">' +
      '<label class="campo"><span>Otra entrevista <em>(con otra área, aunque ya se haya entrevistado)</em></span><select name="otra">' +
        '<option value="">No</option>' +
        datos.carreras.filter(c => c.activa !== false && c.coordinador).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
          .map(c => '<option value="' + c.id + '"' + (otraCa && otraCa.id === c.id ? ' selected' : '') + '>Sí, para ' + esc(c.nombre) + '</option>').join('') +
      '</select></label>' +
      '<p class="meta" style="margin:0">' + (otraCa
        ? 'Puede agendarla él mismo en la página, con su matrícula y su correo, o agéndasela tú con el botón de abajo. El permiso se gasta al agendar.'
        : otraGastada ? 'La que se le permitió para ' + esc(otraGastada.nombre) + ' ya la agendó. Si necesita una más, elige el área otra vez.'
        : 'Al elegir un área, el prospecto puede volver a entrar a la página y agendar con su coordinador, aunque ya haya tenido entrevista.') + '</p>' +
      '</div>';
    const v = UI.ventana(Agenda.titulo(s.nombre),
      '<p class="meta" style="margin-top:0">Matrícula ' + esc(s.matricula) + (s.ciclo ? ' · ' + esc(s.ciclo) : '') +
        (s.escuela ? ' · ' + esc(s.escuela) : '') + ' · ' +
        (suCita ? 'Cita ' + esc(Agenda.fechaCorta(suCita.fecha)) + ' (' + esc(Agenda.ESTADOS[suCita.estado] || suCita.estado) + ')' : 'Sin cita en la agenda') +
        (co ? ' · Coordina ' + esc(Agenda.nombreCompleto(co)) : '') + '</p>' +
      '<div class="tarjeta situacion-manual">' +
      '<label class="campo"><span>Situación <em>(para lo que pasó fuera de la agenda)</em></span><select name="sit-estado">' +
        '<option value="">Automática, según su cita en la agenda</option>' +
        Object.entries(SITUACIONES).map(([k, t]) => '<option value="' + k + '"' + (sit.estado === k ? ' selected' : '') + '>' + esc(t) + '</option>').join('') +
      '</select></label>' +
      '<div class="fila-campos" data-sit-entrevista' + (sit.estado === 'entrevistado' ? '' : ' hidden') + '>' +
        '<label class="campo"><span>Resultado de la entrevista</span><select name="sit-resultado">' +
          Object.entries(RESULTADO_MANUAL).map(([k, t]) => '<option value="' + k + '"' + ((sit.resultado || 'pendiente') === k ? ' selected' : '') + '>' + esc(t) + '</option>').join('') +
        '</select></label>' +
        '<label class="campo"><span>Fecha de la entrevista <em>(opcional)</em></span><input type="date" name="sit-fecha" value="' + esc(sit.fecha || '') + '" max="' + hoy + '"></label>' +
      '</div>' +
      '<label class="campo" data-sit-nota' + (sit.estado ? '' : ' hidden') + '><span>Nota <em>(cómo se acordó, motivo; la ven Admisiones y coordinación)</em></span>' +
        '<textarea name="sit-nota">' + esc(sit.nota || '') + '</textarea></label>' +
      (sit.estado ? '<p class="meta">Puesta por ' + esc(sit.por || '—') + (sit.cuando ? ' el ' + new Date(sit.cuando).toLocaleDateString('es-MX', { dateStyle: 'medium' }) : '') +
        '. Mientras tenga situación, el prospecto ya no puede agendar desde la página.</p>' : '') +
      '</div>' + bloqueOtra +
      '<label class="campo"><span>Nombre ' + nota('nombre') + '</span><input type="text" name="nombre" value="' + esc(s.nombre) + '"></label>' +
      '<div class="fila-campos">' +
      '<label class="campo"><span>Correo ' + nota('correo') + '</span><input type="email" name="correo" value="' + esc(s.correo || '') + '"></label>' +
      '<label class="campo"><span>Celular ' + nota('telefono') + '</span><input type="tel" name="telefono" value="' + esc(s.telefono || '') + '"></label>' +
      '</div><div class="fila-campos">' +
      '<label class="campo"><span>Licenciatura ' + nota('licenciatura') + '</span><select name="licenciatura">' +
        lics.map(l => '<option' + (l === s.licenciatura ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select></label>' +
      '<label class="campo"><span>Resultado del examen ' + nota('resultado') + '</span><select name="resultado">' +
        ress.map(r => '<option' + (norm(r) === norm(s.resultado) ? ' selected' : '') + '>' + esc(r) + '</option>').join('') + '</select></label>' +
      '</div>' +
      '<label class="campo"><span>Observaciones ' + nota('observaciones') + '</span><textarea name="observaciones">' + esc(s.observaciones || '') + '</textarea></label>' +
      '<p class="meta">Lo que cambies aquí se respeta aunque vuelvas a cargar el Excel de Admisiones.</p>' +
      '<div class="pie">' +
      '<button class="btn chico" data-agendar' + (puedeAgendar ? ''
        : ' disabled title="' + (vigente ? 'Ya tiene una cita agendada'
          : s.situacion && s.situacion.estado ? 'Tiene una situación puesta a mano; quítala para agendar' : 'Primero guarda un resultado que le permita agendar') + '"') + '>' +
        (otraCa ? 'Agendar otra entrevista' : 'Agendar entrevista') + '</button>' +
      '<span style="flex:1"></span><button class="btn fantasma" data-cerrar-ficha>Cerrar</button>' +
      '<button class="btn primario" data-guardar>Guardar</button></div>', { sinFoco: true });

    const leerCambios = () => {
      const cambios = {};
      Object.keys(ETIQUETA_CAMPO).forEach(k => {
        const el = v.querySelector('[name=' + k + ']');
        let val = el.value.trim(); if (k === 'correo') val = val.toLowerCase();
        if (val !== (s[k] || '')) cambios[k] = val;
      });
      return cambios;
    };
    const selSit = v.querySelector('[name=sit-estado]');
    selSit.onchange = () => {
      v.querySelector('[data-sit-entrevista]').hidden = selSit.value !== 'entrevistado';
      v.querySelector('[data-sit-nota]').hidden = !selSit.value;
    };
    const leerSituacion = () => {
      const estado = selSit.value;
      if (!estado) return {};
      return { estado, resultado: estado === 'entrevistado' ? v.querySelector('[name=sit-resultado]').value : '',
               fecha: estado === 'entrevistado' ? v.querySelector('[name=sit-fecha]').value : '',
               nota: v.querySelector('[name=sit-nota]').value.trim() };
    };
    const situacionCambio = () => {
      const a = leerSituacion(), b = s.situacion || {};
      return ['estado', 'resultado', 'fecha', 'nota'].some(k => (a[k] || '') !== (b[k] || ''));
    };
    const selOtra = v.querySelector('[name=otra]');
    const otraCambio = () => !!selOtra && selOtra.value !== (otraCa ? otraCa.id : '');
    if (selOtra) selOtra.onchange = () => {
      const b = v.querySelector('[data-agendar]');
      if (selOtra.value && !vigente) { b.disabled = false; b.removeAttribute('title'); b.textContent = 'Agendar otra entrevista'; }
      else if (!puedeAgendar) b.disabled = true;
    };
    const guardar = async (volver) => {
      const cambios = volver ? {} : leerCambios();
      if (!volver && situacionCambio()) {
        try { await Almacen.situacion(s.matricula, leerSituacion()); }
        catch (e) { UI.aviso(e.message, 'error'); return false; }
      }
      if (!volver && otraCambio()) {
        try { await Almacen.otraCita(s.matricula, selOtra.value); }
        catch (e) { UI.aviso(e.message, 'error'); return false; }
      }
      if (!volver && !Object.keys(cambios).length) return true;
      if ('nombre' in cambios && !cambios.nombre) { UI.aviso('El nombre no puede quedar vacío.', 'error'); return false; }
      if (cambios.correo && !/^\S+@\S+\.\S+$/.test(cambios.correo)) { UI.aviso('Ese correo no parece correo.', 'error'); return false; }
      try { await Almacen.editarSolicitante(s.matricula, cambios, volver || []); return true; }
      catch (e) { UI.aviso(e.message, 'error'); return false; }
    };
    v.querySelectorAll('[data-volver]').forEach(a => a.onclick = async ev => {
      ev.preventDefault();
      if (await guardar([a.dataset.volver])) { UI.aviso(ETIQUETA_CAMPO[a.dataset.volver] + ': de vuelta a lo del Excel.', 'ok'); alCambiar && alCambiar(); fichaSolicitante(matricula, quien, alCambiar); }
    });
    v.querySelector('[data-cerrar-ficha]').onclick = () => UI.cerrarVentana();
    v.querySelector('[data-guardar]').onclick = async () => {
      if (!(await guardar())) return;
      UI.cerrarVentana(); UI.aviso('Guardado.', 'ok'); alCambiar && alCambiar();
    };
    v.querySelector('[data-agendar]').onclick = async () => {
      if (Object.keys(leerCambios()).length || otraCambio() || situacionCambio()) {
        if (!(await guardar())) return;
        alCambiar && alCambiar();
      }
      agendarAMano(matricula, quien, alCambiar);
    };
  }

  async function agendarAMano(matricula, quien, alCambiar) {
    const datos = await Almacen.cargar();
    const s = datos.solicitantes.find(x => x.matricula === matricula);
    const otra = s && Agenda.otraCarrera(s, datos);
    const car = otra || (s && datos.carreras.find(c => norm(c.nombre) === norm(s.licenciatura)));
    const co = car && datos.coordinadores.find(x => x.id === car.coordinador);
    if (!co) return UI.aviso('Su licenciatura no tiene coordinador asignado. Asígnalo en Coordinadores.', 'error');
    if (!otra && Agenda.permiso(s) !== 'ok') return UI.aviso('Con su resultado actual no puede agendar. Corrígelo en su ficha.', 'error');
    let mod = 'presencial', fecha = null, hora = null;
    const hay = m => Agenda.proximos(co, datos, { modalidad: m, sinAnticipacion: true, dias: 35 }).some(d => d.espacios.length);
    if (!hay('presencial') && hay('linea')) mod = 'linea';
    const sinLiga = Agenda.ligaValida(co.liga) !== 'ok';
    const v = UI.ventana('Agendar a ' + Agenda.titulo(s.nombre) + (otra ? ' · ' + otra.nombre : ''),
      '<div class="centro" style="margin:0"><div class="selector" data-mods></div></div>' +
      '<div class="dias" data-dias style="margin-top:0"></div><div class="horas" data-horas></div>' +
      '<label class="campo"><span>Celular <em>(opcional)</em></span><input type="tel" name="telefono" value="' + esc(s.telefono || '') + '"></label>' +
      '<p class="meta">Horarios libres de ' + esc(Agenda.nombreCompleto(co)) + ', sin la anticipación mínima que se le pide al prospecto.' +
      (sinLiga ? ' <b>No tiene liga de reunión capturada, así que no se ofrece en línea.</b>' : '') + '</p>' +
      '<div class="pie"><button class="btn fantasma" data-volver-ficha>Volver</button><button class="btn primario" data-ok disabled>Agendar aquí</button></div>',
      { ancha: true, sinFoco: true });
    function pintar() {
      v.querySelector('[data-mods]').innerHTML = ['presencial', 'linea'].map(m =>
        '<button data-mod="' + m + '" class="' + (m === mod ? 'activo' : '') + '">' + ICONO[m] + Agenda.MODALIDADES[m] + '</button>').join('');
      const dias = Agenda.proximos(co, datos, { modalidad: mod, sinAnticipacion: true, dias: 35 });
      if (!fecha || !dias.some(d => d.fecha === fecha && d.espacios.length)) {
        const p = dias.find(d => d.espacios.length); fecha = p ? p.fecha : null; hora = null;
      }
      v.querySelector('[data-dias]').innerHTML = dias.map(d => '<button class="dia' + (d.fecha === fecha ? ' activo' : '') +
        '" data-fecha="' + d.fecha + '"' + (d.espacios.length ? '' : ' disabled') + '><small>' + Agenda.fechaCorta(d.fecha).split(' ')[0] +
        '</small><b>' + Agenda.aFecha(d.fecha).getDate() + '</b><small>' + Agenda.fechaCorta(d.fecha).split(' ')[2] + '</small></button>').join('');
      const dia = dias.find(d => d.fecha === fecha);
      v.querySelector('[data-horas]').innerHTML = dia ? dia.espacios.map(e => '<button class="hora' + (e.hora === hora ? ' activo' : '') +
        '" data-hora="' + e.hora + '">' + Agenda.horaBonita(e.hora) + '</button>').join('') :
        '<div class="vacio">No hay horarios libres en esta modalidad' + (mod === 'linea' && sinLiga ? ': falta la liga de reunión del coordinador' : '') +
        '. Ábrelos en el horario de ' + esc(co.nombre.split(' ')[0]) + '.</div>';
      v.querySelector('[data-ok]').disabled = !hora;
    }
    v.addEventListener('click', async e => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.dataset.mod) { mod = b.dataset.mod; hora = null; pintar(); }
      else if (b.dataset.fecha) { fecha = b.dataset.fecha; hora = null; pintar(); }
      else if (b.dataset.hora) { hora = b.dataset.hora; pintar(); }
      else if ('volverFicha' in b.dataset) fichaSolicitante(matricula, quien, alCambiar);
      else if ('ok' in b.dataset) {
        try {
          await Almacen.agendar(matricula, fecha, hora, mod, v.querySelector('[name=telefono]').value.trim());
          UI.cerrarVentana(); UI.aviso('Agendada: ' + Agenda.fechaCorta(fecha) + ', ' + Agenda.horaBonita(hora) + ' — recuerda avisarle.', 'ok');
          alCambiar && alCambiar();
        } catch (err) { UI.aviso(err.message === 'OCUPADO' ? 'Ese horario se acaba de ocupar.' : err.message, 'error'); }
      }
    });
    pintar();
  }

  /* ── Mover una cita ────────────────────────────────────────
     Desde dentro no se exige la anticipación: si coordinación
     acuerda con el prospecto verse mañana, se puede. */
  async function mover(c, quien, alCambiar) {
    const datos = await Almacen.cargar();
    const co = datos.coordinadores.find(x => x.id === c.coordinador);
    let mod = c.modalidad, fecha = null, hora = null;
    const v = UI.ventana('Nuevo horario para ' + c.nombre.split(' ')[0],
      '<div class="centro" style="margin:0"><div class="selector" data-mods></div></div>' +
      '<div class="dias" data-dias style="margin-top:0"></div><div class="horas" data-horas></div>' +
      '<p class="meta">Sólo aparecen los horarios libres de ' + esc(Agenda.nombreCompleto(co)) +
      '. Si no ves el que acordaron, primero ábrelo en su horario.</p>' +
      '<div class="pie"><button class="btn fantasma" data-volver>Volver</button><button class="btn primario" data-ok disabled>Mover aquí</button></div>',
      { ancha: true, sinFoco: true });
    function pintar() {
      v.querySelector('[data-mods]').innerHTML = ['presencial', 'linea'].map(m =>
        '<button data-mod="' + m + '" class="' + (m === mod ? 'activo' : '') + '">' + ICONO[m] + Agenda.MODALIDADES[m] + '</button>').join('');
      const dias = Agenda.proximos(co, datos, { modalidad: mod, ignorar: c.id, sinAnticipacion: true, dias: 35 });
      if (!fecha || !dias.some(d => d.fecha === fecha && d.espacios.length)) {
        const p = dias.find(d => d.espacios.length); fecha = p ? p.fecha : null; hora = null;
      }
      v.querySelector('[data-dias]').innerHTML = dias.map(d => '<button class="dia' + (d.fecha === fecha ? ' activo' : '') +
        '" data-fecha="' + d.fecha + '"' + (d.espacios.length ? '' : ' disabled') + '><small>' + Agenda.fechaCorta(d.fecha).split(' ')[0] +
        '</small><b>' + Agenda.aFecha(d.fecha).getDate() + '</b><small>' + Agenda.fechaCorta(d.fecha).split(' ')[2] + '</small></button>').join('');
      const dia = dias.find(d => d.fecha === fecha);
      v.querySelector('[data-horas]').innerHTML = dia ? dia.espacios.map(e => '<button class="hora' + (e.hora === hora ? ' activo' : '') +
        '" data-hora="' + e.hora + '">' + Agenda.horaBonita(e.hora) + '</button>').join('') :
        '<div class="vacio">No hay horarios libres en esta modalidad.</div>';
      v.querySelector('[data-ok]').disabled = !hora;
    }
    v.addEventListener('click', async e => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.dataset.mod) { mod = b.dataset.mod; hora = null; pintar(); }
      else if (b.dataset.fecha) { fecha = b.dataset.fecha; hora = null; pintar(); }
      else if (b.dataset.hora) { hora = b.dataset.hora; pintar(); }
      else if ('volver' in b.dataset) ficha(c.id, quien, alCambiar);
      else if ('ok' in b.dataset) {
        try {
          await Almacen.moverCita(c.id, fecha, hora, mod, quien);
          UI.cerrarVentana(); UI.aviso('Cita movida al ' + Agenda.fechaCorta(fecha) + ', ' + Agenda.horaBonita(hora) + '.', 'ok');
          alCambiar && alCambiar();
        } catch (err) { UI.aviso(err.message === 'OCUPADO' ? 'Ese horario se acaba de ocupar.' : err.message, 'error'); }
      }
    });
    pintar();
  }

  /* ── Solicitantes del Excel que aún no tienen cita ─────────
     «Por agendar» = pueden y no han agendado (o faltaron).
     «A consideración» = el coordinador decide si los entrevista. */
  const norm = t => Importar.norm(t);
  function deCarreras(datos, idsCarrera) {
    const nombres = datos.carreras.filter(c => idsCarrera.includes(c.id)).map(c => norm(c.nombre));
    return datos.solicitantes.filter(s => !s.fuera && nombres.includes(norm(s.licenciatura)));
  }
  function sinCita(s, datos) {
    const hoy = Agenda.hoy();
    return !datos.citas.some(c => c.matricula === s.matricula &&
      (c.estado === 'realizada' || (c.estado === 'agendada' && c.fecha >= hoy)));
  }
  function porAgendar(lista, datos) { return lista.filter(s => Agenda.permiso(s) === 'ok' && sinCita(s, datos)); }
  function aConsideracion(lista) {
    return lista.filter(s => /^a consideraci/i.test(norm(s.resultado)) && !(s.situacion && s.situacion.estado));
  }
  function tablaSolicitantes(lista, op = {}) {
    if (!lista.length) return '<div class="vacio"><b>' + (op.vacio || 'Nadie en esta lista.') + '</b></div>';
    return '<div class="tabla-caja"><table class="tabla"><thead><tr><th>Solicitante</th><th>Licenciatura</th><th>Examen</th><th>Correo</th><th></th></tr></thead><tbody>' +
      lista.slice().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map(s => {
        const consid = /^a consideraci/i.test(norm(s.resultado));
        return '<tr style="cursor:default"><td><b>' + esc(Agenda.titulo(s.nombre)) + '</b><span class="meta">' + esc(s.matricula) +
          (s.ciclo ? ' · ' + esc(s.ciclo) : '') + '</span></td>' +
          '<td>' + esc(s.licenciatura) + '</td>' +
          '<td>' + esc(s.resultado || '—') + (s.promedio && s.promedio !== 'Cumple' ? '<span class="meta">Promedio: ' + esc(s.promedio) + '</span>' : '') +
          (s.observaciones ? '<span class="meta">' + esc(s.observaciones) + '</span>' : '') + '</td>' +
          '<td>' + (s.correo ? '<a href="mailto:' + esc(s.correo) + '">' + esc(s.correo) + '</a>' : '<span class="meta">Sin correo</span>') + '</td>' +
          '<td style="text-align:right">' + (consid
            ? '<button class="btn chico' + (s.habilitado ? ' fantasma' : ' primario') + '" data-habilitar="' + esc(s.matricula) + '" data-si="' + (s.habilitado ? '' : '1') + '">' +
              (s.habilitado ? 'Quitar permiso' : 'Lo entrevisto') + '</button>' +
              (s.habilitado ? '<span class="meta">Ya puede agendar</span>' : '')
            : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* ── Entrar (sólo con la base de verdad) ───────────────────
     Coordinadores con su correo; Admisiones con su usuario. La clave
     es propia de la agenda y la da Admisiones. */
  function pantallaEntrar(contenedor, titulo, ayuda) {
    return new Promise(listo => {
      contenedor.innerHTML = '<form class="tarjeta entrar" novalidate>' +
        '<span class="rotulo" style="justify-content:center"><b>IBERO Tijuana</b><span class="barra">/</span>Admisiones</span>' +
        '<h2>' + esc(titulo) + '</h2><p class="meta">' + ayuda + '</p>' +
        '<label class="campo" style="text-align:left"><span>Correo o usuario</span><input type="text" name="usuario" autocomplete="username"></label>' +
        '<label class="campo" style="text-align:left"><span>Clave</span><input type="password" name="clave" autocomplete="current-password"></label>' +
        '<p class="aviso-campo oculto" data-error></p>' +
        '<button class="btn primario">Entrar</button></form>';
      const f = contenedor.querySelector('form');
      setTimeout(() => f.usuario.focus(), 30);
      f.addEventListener('submit', async e => {
        e.preventDefault();
        const err = f.querySelector('[data-error]');
        const boton = f.querySelector('button');
        boton.disabled = true;
        try {
          const s = await Almacen.entrar(f.usuario.value, f.clave.value);
          listo({ sesion: s, clave: f.clave.value });
        } catch (x) {
          err.textContent = x.message; err.classList.remove('oculto');
          f.clave.select();
        } finally { boton.disabled = false; }
      });
    });
  }

  /* La primera vez que un coordinador entra con la clave temporal que
     le dio Admisiones, pone la suya antes de ver su agenda. Si recién
     la escribió al entrar, no se le vuelve a pedir. */
  function pantallaClaveNueva(contenedor, temporal) {
    return new Promise(listo => {
      contenedor.innerHTML = '<form class="tarjeta entrar" novalidate>' +
        '<span class="rotulo" style="justify-content:center"><b>IBERO Tijuana</b><span class="barra">/</span>Admisiones</span>' +
        '<h2>Pon tu propia clave</h2><p class="meta">La que te mandaron es temporal. Escoge una que sólo tú sepas; con ella entrarás de aquí en adelante.</p>' +
        (temporal ? '' : '<label class="campo" style="text-align:left"><span>Clave que te mandaron</span><input type="password" name="actual" autocomplete="current-password"></label>') +
        '<label class="campo" style="text-align:left"><span>Tu clave nueva <em>(mínimo 6 caracteres)</em></span><input type="password" name="nueva" autocomplete="new-password"></label>' +
        '<label class="campo" style="text-align:left"><span>Escríbela otra vez</span><input type="password" name="otra" autocomplete="new-password"></label>' +
        '<p class="aviso-campo oculto" data-error></p>' +
        '<button class="btn primario">Guardar y entrar</button></form>';
      const f = contenedor.querySelector('form');
      setTimeout(() => (f.actual || f.nueva).focus(), 30);
      f.addEventListener('submit', async e => {
        e.preventDefault();
        const err = f.querySelector('[data-error]');
        const decir = t => { err.textContent = t; err.classList.remove('oculto'); };
        if (f.nueva.value.length < 6) return decir('La clave nueva debe tener al menos 6 caracteres.');
        if (f.nueva.value !== f.otra.value) return decir('Las dos no coinciden. Escríbela igual en ambos campos.');
        const boton = f.querySelector('button');
        boton.disabled = true;
        try {
          await Almacen.miClave(temporal || f.actual.value, f.nueva.value);
          UI.aviso('Listo, ya tienes tu clave.', 'ok');
          listo();
        } catch (x) {
          decir(x.message === 'La clave actual no coincide.' ? 'La clave que te mandaron no coincide. Revísala en el mensaje.' : x.message);
        } finally { boton.disabled = false; }
      });
    });
  }

  /* Cambiar la clave propia */
  function cambiarClave() {
    const v = UI.ventana('Cambiar mi clave',
      '<label class="campo"><span>Clave actual</span><input type="password" name="actual" autocomplete="current-password"></label>' +
      '<label class="campo"><span>Clave nueva <em>(mínimo 6 caracteres)</em></span><input type="password" name="nueva" autocomplete="new-password"></label>' +
      '<div class="pie"><button class="btn fantasma" data-no>Cancelar</button><button class="btn primario" data-si>Cambiar</button></div>');
    v.querySelector('[data-no]').onclick = UI.cerrarVentana;
    v.querySelector('[data-si]').onclick = async () => {
      try {
        await Almacen.miClave(v.querySelector('[name=actual]').value, v.querySelector('[name=nueva]').value);
        UI.cerrarVentana(); UI.aviso('Listo, ya cambió tu clave.', 'ok');
      } catch (e) { UI.aviso(e.message, 'error'); }
    };
  }

  /* Clave legible para dar a un coordinador: sin 0/O ni 1/l */
  function claveNueva() {
    const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
    const b = new Uint8Array(8); crypto.getRandomValues(b);
    const t = Array.from(b, x => abc[x % abc.length]).join('');
    return t.slice(0, 4) + '-' + t.slice(4);
  }

  /* Sólo Admisiones avisa (o el modo de prueba local) */
  function puedeAvisar() {
    const s = Almacen.sesion && Almacen.sesion();
    return !Almacen.necesitaSesion || !!(s && s.rol === 'admin');
  }

  return { avisarCitas, correoCita, tabla, ficha, fichaSolicitante, agendarAMano, situacionManual, SITUACIONES, mover, modalidad, insignia, resultado, ICONO,
           deCarreras, sinCita, porAgendar, aConsideracion, tablaSolicitantes,
           pantallaEntrar, pantallaClaveNueva, cambiarClave, claveNueva };
})();
