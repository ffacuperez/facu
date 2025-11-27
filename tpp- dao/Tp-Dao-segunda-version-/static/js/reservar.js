// API endpoints
const API_CLIENTES = '/api/clientes';
const API_CANCHAS = '/api/canchas';
const API_DEPORTES = '/api/deportes';
const API_SERVICIOS = '/api/servicios';
const API_RESERVAS = '/api/reservas';
const API_METODOS = '/api/metodos';

// Duraciones por deporte (minutos). Deben coincidir con el backend.
const DURACIONES_MIN = {
  'padel': 60,
  'pádel': 60,
  'tenis': 60,
  'futbol': 60,
  'fútbol': 60,
  'basket': 60,
  'basquet': 60,
  'baloncesto': 60,
};
const canchasById = {};
const deportesById = {};
const canchasPorDeporte = {}; // {id_deporte: [canchas]}
const serviciosAll = {};
const serviciosById = {};
let metodosPago = [];
const deportesByName = {}; // map normalized-name -> id_deporte
let clientesAll = []; // Array global de clientes

function normalizeName(s){
  if(!s) return '';
  // eliminar diacríticos y normalizar espacios, pasar a minúsculas
  try{
    return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
  }catch(e){
    // fallback más simple si normalize con \\p no está disponible
    return s.normalize ? s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim() : String(s).toLowerCase().trim();
  }
}

// Manejo de selección de reserva: muestra acciones de pago según método o si está pagada
async function selectReserva(r){
  // precargar formulario con datos básicos
  document.getElementById('select-cliente').value = r.id_cliente;
  document.getElementById('select-cancha').value = r.id_cancha;
  document.getElementById('fecha').value = r.fecha_reserva;
  document.getElementById('hora_inicio').value = r.hora_inicio;
  document.getElementById('hora_fin').value = r.hora_fin;
  computeAndShowTotal();
  // almacenar selección global
  window.selectedReservaId = r.id_reserva;

  const resultDiv = document.getElementById('result');
  resultDiv.innerHTML = '';

  // Si ya tiene pago registrado
  if(r.pago && r.pago.metodo_nombre){
    const m = (r.pago.metodo_nombre || '').toLowerCase();
    if(m.includes('efect') ){
      resultDiv.innerHTML = `<div class="alert alert-info">Reserva seleccionada: ya fue pagada en efectivo (monto: $${r.pago.monto}).</div>`;
    } else if(m.includes('tarjeta') || m.includes('card')){
      resultDiv.innerHTML = `<div class="alert alert-info">Reserva seleccionada: ya fue pagada con tarjeta (monto: $${r.pago.monto}).</div>`;
    } else {
      resultDiv.innerHTML = `<div class="alert alert-info">Reserva seleccionada: pago registrado (${r.pago.metodo_nombre})</div>`;
    }
    // ocultar opciones de pago (ya está pagada)
    document.getElementById('pagar_ahora').checked = false;
    const pagoOpts = document.getElementById('pago-options'); if(pagoOpts) pagoOpts.style.display = 'none';
    // remover botón de pagar si existe
    const existing = document.getElementById('btn-pagar-reserva'); if(existing) existing.remove();
    return;
  }

  // Si no está pagada, mostrar controles para pagar la reserva seleccionada
  document.getElementById('pagar_ahora').checked = true;
  const pagoOpts = document.getElementById('pago-options'); if(pagoOpts) pagoOpts.style.display = 'block';
  // crear botón de pago específico para la reserva
  let btn = document.getElementById('btn-pagar-reserva');
  if(!btn){
    btn = document.createElement('button');
    btn.id = 'btn-pagar-reserva';
    btn.type = 'button';
    btn.className = 'btn btn-success btn-sm mt-2';
    btn.textContent = 'Pagar reserva seleccionada';
    const parent = document.getElementById('pago-options');
    if(parent) parent.appendChild(btn);
    btn.addEventListener('click', async ()=>{
      const metodoId = parseInt(document.getElementById('select-metodo').value);
      if(!metodoId){ alert('Seleccione un método de pago'); return; }
      const monto = r.precio_total || document.getElementById('precio-total').value;
      try{
        const resp = await fetch(`/api/reservas/${window.selectedReservaId}/pagar`, {method:'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({id_metodo: metodoId, monto: monto})});
        if(resp.status === 201){
          const pd = await resp.json();
          resultDiv.innerHTML = `<div class="alert alert-success">Pago registrado (ID: ${pd.id_pago})</div>`;
          // refrescar lista y estado
          onCanchaFechaChange();
          // ocultar boton
          btn.remove();
        } else {
          const err = await resp.json();
          resultDiv.innerHTML = `<div class="alert alert-warning">Pago fallido: ${err.error || 'error'}</div>`;
        }
      }catch(e){ resultDiv.innerHTML = `<div class="alert alert-danger">Error de red al intentar pagar</div>`; }
    });
  }
}

async function fetchJson(url){
  try{
    const res = await fetch(url);
    if(!res.ok) return null;
    return await res.json();
  }catch(e){
    return null;
  }
}

// Helper utilities at module scope (used by slot rendering)
function pad(n){ return String(n).padStart(2,'0'); }
function timeStrToMin(t){ const p = String(t).split(':').map(x=>parseInt(x,10)); return (p[0]||0)*60 + (p[1]||0); }
function fmtMin(m){ let mm = m % 1440; return pad(Math.floor(mm/60)) + ':' + pad(mm%60); }
function intervalsOverlap(aS,aE,bS,bE){
  for(const offA of [0,1440]){
    const as = aS + offA, ae = aE + offA;
    for(const offB of [0,1440]){
      const bs = bS + offB, be = bE + offB;
      if(as < be && bs < ae) return true;
    }
  }
  return false;
}

async function loadSelects(){
  console.log('🔄 Iniciando loadSelects...');
  const clientes = await fetchJson(API_CLIENTES) || [];
  clientesAll = clientes; // Guardar en variable global
  console.log('✅ Clientes cargados:', clientes.length);
  const deportes = await fetchJson(API_DEPORTES) || [];
  console.log('✅ Deportes cargados:', deportes.length);
  const canchas = await fetchJson(API_CANCHAS) || [];
  console.log('✅ Canchas cargadas:', canchas.length);
  const servicios = await fetchJson(API_SERVICIOS) || [];
  console.log('✅ Servicios cargados:', servicios.length);

  // Cargar clientes con lista visible y búsqueda
  const clientesList = document.getElementById('clientes-list');
  const buscarCliente = document.getElementById('buscar-cliente');
  const selectCliente = document.getElementById('select-cliente');
  const clienteSeleccionadoCard = document.getElementById('cliente-seleccionado-card');
  const clienteSeleccionadoNombre = document.getElementById('cliente-seleccionado-nombre');
  const btnCambiarCliente = document.getElementById('btn-cambiar-cliente');
  
  let todosLosClientes = clientes;
  
  function renderClientesList(clientesAMostrar) {
    clientesList.innerHTML = '';
    
    if(clientesAMostrar.length === 0) {
      clientesList.innerHTML = '<div class="list-group-item text-muted">No se encontraron clientes</div>';
      return;
    }
    
    clientesAMostrar.forEach(c => {
      const item = document.createElement('a');
      item.href = '#';
      item.className = 'list-group-item list-group-item-action cliente-item';
      item.dataset.id = c.id_cliente;
      item.dataset.nombre = c.nombre;
      item.dataset.apellido = c.apellido;
      item.dataset.dni = c.dni;
      item.innerHTML = `<strong>${c.apellido}, ${c.nombre}</strong><br><small class="text-muted">DNI: ${c.dni}</small>`;
      
      item.addEventListener('click', function(e) {
        e.preventDefault();
        seleccionarCliente(c.id_cliente, c.nombre, c.apellido, c.dni);
      });
      
      clientesList.appendChild(item);
    });
  }
  
  function seleccionarCliente(id, nombre, apellido, dni) {
    // Actualizar input hidden
    selectCliente.value = id;
    
    // Mostrar tarjeta de cliente seleccionado
    clienteSeleccionadoNombre.textContent = `${nombre} ${apellido} - DNI: ${dni}`;
    clienteSeleccionadoCard.style.display = 'block';
    
    // Ocultar lista y buscador
    clientesList.style.display = 'none';
    buscarCliente.style.display = 'none';
  }
  
  // Botón para cambiar cliente
  btnCambiarCliente.addEventListener('click', function() {
    // Limpiar selección
    selectCliente.value = '';
    clienteSeleccionadoCard.style.display = 'none';
    
    // Mostrar lista y buscador
    clientesList.style.display = 'block';
    buscarCliente.style.display = 'block';
    buscarCliente.value = '';
    
    // Renderizar todos los clientes
    renderClientesList(todosLosClientes);
  });
  
  // Renderizar todos inicialmente
  renderClientesList(todosLosClientes);
  
  // Búsqueda por apellido con filtrado en tiempo real
  buscarCliente.addEventListener('input', function() {
    const termino = this.value.toLowerCase().trim();
    
    if(termino === '') {
      renderClientesList(todosLosClientes);
    } else {
      const clientesFiltrados = todosLosClientes.filter(c => 
        c.apellido.toLowerCase().includes(termino)
      );
      renderClientesList(clientesFiltrados);
    }
  });

  // Cargar deportes
  const selDeporte = document.getElementById('select-deporte');
  deportes.forEach(d => {
    deportesById[d.id_deporte] = d;
    const key = normalizeName(d.nombre || '');
    deportesByName[key] = d.id_deporte;
    
    const opt = document.createElement('option');
    opt.value = d.id_deporte;
    opt.textContent = d.nombre;
    selDeporte.appendChild(opt);
  });

  // Organizar canchas por deporte
  canchas.forEach(c => {
    canchasById[c.id_cancha] = c;
    if (c.id_deporte) {
      if (!canchasPorDeporte[c.id_deporte]) {
        canchasPorDeporte[c.id_deporte] = [];
      }
      canchasPorDeporte[c.id_deporte].push(c);
    }
  });

  // Evento cuando cambia el deporte seleccionado
  selDeporte.addEventListener('change', function() {
    const idDeporte = parseInt(this.value);
    const selCancha = document.getElementById('select-cancha');
    
    // Ocultar mensaje de iluminación obligatoria
    const msgIlum = document.getElementById('msg-iluminacion-obligatoria');
    if(msgIlum) msgIlum.style.display = 'none';
    
    // Limpiar select de canchas
    selCancha.innerHTML = '<option value="">Seleccionar cancha...</option>';
    
    if (idDeporte && canchasPorDeporte[idDeporte]) {
      // Habilitar select y poblar con canchas del deporte
      selCancha.disabled = false;
      canchasPorDeporte[idDeporte].forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.id_cancha;
        opt.textContent = `${c.nombre} — ${c.superficie || ''} — $${c.precio_hora}/h`;
        selCancha.appendChild(opt);
      });
    } else {
      // Deshabilitar si no hay deporte seleccionado
      selCancha.disabled = true;
    }
    
    // Limpiar selección de cancha y resetear UI
    selCancha.value = '';
    renderServiciosForCancha();
    onCanchaFechaChange();
    computeAndShowTotal();
  });

  // cuando cambia la cancha o la fecha, recargar reservas y slots
  document.getElementById('select-cancha').addEventListener('change', () => {
    // Ocultar mensaje de iluminación obligatoria
    const msgIlum = document.getElementById('msg-iluminacion-obligatoria');
    if(msgIlum) msgIlum.style.display = 'none';
    
    // populateHoraOptions solo existe si el elemento #hora_inicio es un SELECT (compatibilidad con versiones antiguas)
    try{
      if(typeof populateHoraOptions === 'function') populateHoraOptions(23);
    }catch(e){}
    renderServiciosForCancha(); onCanchaFechaChange(); computeAndShowTotal();
  });
  document.getElementById('fecha').addEventListener('change', () => {
    // Ocultar mensaje de iluminación obligatoria
    const msgIlum = document.getElementById('msg-iluminacion-obligatoria');
    if(msgIlum) msgIlum.style.display = 'none';
    onCanchaFechaChange();
  });

  // Configurar fecha mínima (hoy) y máxima (hoy + 1 mes)
  const inputFecha = document.getElementById('fecha');
  if (inputFecha) {
    const hoy = new Date();
    const yyyy = hoy.getFullYear();
    const mm = String(hoy.getMonth() + 1).padStart(2, '0');
    const dd = String(hoy.getDate()).padStart(2, '0');
    const fechaMin = `${yyyy}-${mm}-${dd}`;
    inputFecha.min = fechaMin;
    
    // Fecha máxima: hoy + 30 días
    const maxDate = new Date(hoy);
    maxDate.setDate(maxDate.getDate() + 30);
    const maxYYYY = maxDate.getFullYear();
    const maxMM = String(maxDate.getMonth() + 1).padStart(2, '0');
    const maxDD = String(maxDate.getDate()).padStart(2, '0');
    const fechaMax = `${maxYYYY}-${maxMM}-${maxDD}`;
    inputFecha.max = fechaMax;
    
    console.log(`Fecha mínima: ${fechaMin}, máxima: ${fechaMax}`);
  }

  // Ensure slots/reservas UI are hidden until a cancha+fecha are selected
  try{
    const slotsDivInit = document.getElementById('slots-list');
    const slotsContainerInit = document.getElementById('slots-container');
    const reservasListInit = document.getElementById('reservas-list');
    const slotsMsgInit = document.getElementById('slots-msg');
    if(slotsDivInit) slotsDivInit.style.display = 'none';
    if(slotsContainerInit) slotsContainerInit.style.display = 'none';
    if(reservasListInit) reservasListInit.innerHTML = '';
    if(slotsMsgInit) slotsMsgInit.style.display = 'block';
  }catch(e){/* ignore */}

  // poblar select de horas de inicio en pasos de 30 minutos (08:00 - 23:00).
    const selHora = document.getElementById('hora_inicio');
    function pad(n){ return String(n).padStart(2,'0'); }
    // si existe un select visible para hora_inicio (caso anterior), poblarlo; sino no hacemos nada
    if(selHora && selHora.tagName === 'SELECT'){
      function populateHoraOptions(maxStart=23){
        selHora.innerHTML = '<option value="">Seleccionar hora...</option>';
        const startMin = 8*60; // 08:00
        const endMin = maxStart*60; // 23:00
        for(let m = startMin; m <= endMin; m += 30){
          const hh = pad(Math.floor(m/60)) + ':' + pad(m%60);
          const opt = document.createElement('option');
          opt.value = hh;
          opt.textContent = hh;
          selHora.appendChild(opt);
        }
      }
      populateHoraOptions(23);
    }

    // utilidad: obtener duración de la cancha (priorizar objeto deporte si viene del API)
  function getCanchaDur(idCancha){
    const c = canchasById[idCancha];
    if(!c) return 60;
    if(c.deporte && c.deporte.duracion_minutos) return parseInt(c.deporte.duracion_minutos,10);
    const deporteText = (c.tipo_deporte || '').toLowerCase();
    return DURACIONES_MIN[deporteText] || 60;
  }

  // cuando cambia la hora de inicio, actualizar hora_fin automáticamente
  selHora.addEventListener('change', () => {
    const v = selHora.value;
    if(!v){ document.getElementById('hora_fin').value = '' ; return; }
    const canchaSel = document.getElementById('select-cancha').value;
    const parts = v.split(':').map(x=>parseInt(x,10));
    const startHour = parts[0];
    const startMin = parts[1];
    const dur = getCanchaDur(canchaSel) || 60;
    const endDate = new Date(0,0,0,startHour,startMin);
    endDate.setMinutes(endDate.getMinutes() + dur);
    const eh = pad(endDate.getHours()%24);
    const em = pad(endDate.getMinutes());
    document.getElementById('hora_fin').value = `${eh}:${em}`;
    
    // Recalcular total y verificar iluminación obligatoria
    computeAndShowTotal();
  });

  const serviciosDiv = document.getElementById('servicios-list');
  // almacenar servicios globalmente y renderizar según cancha seleccionada
  servicios.forEach(s => { serviciosAll[s.id_servicio] = s; serviciosById[s.id_servicio] = s; });
  renderServiciosForCancha();

  // cargar métodos de pago
  const metodos = await fetchJson(API_METODOS) || [];
  metodosPago = metodos;
  const selMet = document.getElementById('select-metodo');
  if(selMet){
    metodos.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m.id_metodo;
      opt.textContent = m.nombre;
      selMet.appendChild(opt);
    });
  }
}

async function renderServiciosForCancha(){
  const serviciosDiv = document.getElementById('servicios-list');
  const serviciosSection = document.getElementById('servicios-section');
  const serviciosDisabledMsg = document.getElementById('servicios-disabled-msg');
  serviciosDiv.innerHTML = '';
  const idCancha = document.getElementById('select-cancha').value;
  let canchaObj = canchasById[idCancha] || {};
  // intentar obtener la cancha fresca del servidor (incluye campo 'deporte' cuando está relacionado)
  if(idCancha){
    try{
      const resCan = await fetch(`${API_CANCHAS}/${idCancha}`);
      if(resCan && resCan.ok){
        const fresh = await resCan.json();
        canchaObj = fresh;
        canchasById[idCancha] = fresh;
      }
    }catch(e){
      // ignore
    }
  }
  // obtener id_deporte desde la relación 'deporte' o desde la columna id_deporte
  let idDeporte = canchaObj.deporte ? canchaObj.deporte.id_deporte : (canchaObj.id_deporte || null);
  // si no existe id_deporte, intentar inferirlo por el texto tipo_deporte (coincidencia por nombre)
  if(!idDeporte && canchaObj.tipo_deporte){
    const lookup = normalizeName(canchaObj.tipo_deporte || '');
    if(deportesByName[lookup]){
      idDeporte = deportesByName[lookup];
    } else {
      const alt = lookup.replace(/o$/,'ó');
      if(deportesByName[alt]){
        idDeporte = deportesByName[alt];
      }
    }
  }

  // Si no hay cancha seleccionada, mostrar mensaje y no activar opciones
  if(!idCancha){
    if(serviciosSection) serviciosSection.style.display = 'none';
    if(serviciosDisabledMsg) serviciosDisabledMsg.style.display = 'block';
    for(const k in serviciosById) delete serviciosById[k];
    computeAndShowTotal();
    return;
  }

  // si hay cancha, mostrar seccion y ocultar mensaje
  if(serviciosSection) serviciosSection.style.display = 'block';
  if(serviciosDisabledMsg) serviciosDisabledMsg.style.display = 'none';

  // Preferir pedir servicios específicos del deporte para asegurar datos actualizados
  let filtered = [];
  try{
    if(idDeporte){
      const url = `/api/deportes/${idDeporte}/servicios`;
      const res = await fetch(url);
      if(res.ok) {
        filtered = await res.json();
      } else {
        console.warn('/api/deportes/'+idDeporte+'/servicios returned', res.status);
      }
    }
  }catch(e){
    console.warn('Error fetching servicios por deporte', e);
    filtered = [];
  }

  // si no se obtuvieron, usar el endpoint global como fallback
  if(!filtered || filtered.length === 0){
    const list = Object.values(serviciosAll || {});
    filtered = list.filter(s => s.activo && (!s.id_deporte || String(s.id_deporte) === String(idDeporte)));
  }

  if(!filtered || filtered.length === 0){
    serviciosDiv.innerHTML = '<small class="text-muted">No hay servicios adicionales disponibles para este deporte</small>';
    for(const k in serviciosById) delete serviciosById[k];
    return;
  }

  // reconstruir mapping local de servicios por id para uso en cálculo
  for(const k in serviciosById) delete serviciosById[k];
  filtered.forEach(s => { serviciosById[parseInt(s.id_servicio)] = s; });

  // Obtener nombre de la cancha para determinar tipo (Fútbol 5, 7, 11)
  const nombreCancha = (canchaObj.nombre || '').toLowerCase();
  
  filtered.forEach(s => {
    const nombreServicio = (s.nombre || '').toLowerCase();
    const id = `serv-${s.id_servicio}`;
    const wrapper = document.createElement('div');
    wrapper.className = 'd-flex align-items-center gap-2';
    
    // Determinar si mostrar selector de cantidad y sus límites
    let mostrarSelector = true;
    let minCantidad = 1;
    let maxCantidad = 10;
    let cantidadDefault = 1;
    
    // ILUMINACIÓN: Solo checkbox, sin selector
    if (nombreServicio.includes('iluminación') || nombreServicio.includes('iluminacion')) {
      mostrarSelector = false;
    }
    // PELOTA (Fútbol): 1-2
    else if (nombreServicio.includes('pelota') && !nombreServicio.includes('pack')) {
      minCantidad = 1;
      maxCantidad = 2;
    }
    // PECHERAS: Filtrar según tipo de cancha y ocultar las que no corresponden
    else if (nombreServicio.includes('pecheras')) {
      // Determinar si esta pechera corresponde a la cancha actual
      let mostrarPechera = false;
      if (nombreServicio.includes('fútbol 5') || nombreServicio.includes('futbol 5')) {
        mostrarPechera = nombreCancha.includes('fútbol 5') || nombreCancha.includes('futbol 5');
      } else if (nombreServicio.includes('fútbol 7') || nombreServicio.includes('futbol 7')) {
        mostrarPechera = nombreCancha.includes('fútbol 7') || nombreCancha.includes('futbol 7');
      } else if (nombreServicio.includes('fútbol 11') || nombreServicio.includes('futbol 11')) {
        mostrarPechera = nombreCancha.includes('fútbol 11') || nombreCancha.includes('futbol 11');
      }
      
      // Si no corresponde a esta cancha, no mostrar este servicio
      if (!mostrarPechera) {
        return; // skip este servicio
      }
      
      mostrarSelector = false; // Las pecheras solo tienen checkbox (son el set completo)
    }
    // PACK DE 3 PELOTAS (Tenis/Pádel): 0-3
    else if (nombreServicio.includes('pack') && nombreServicio.includes('pelotas')) {
      minCantidad = 0;
      maxCantidad = 3;
      cantidadDefault = 1;
    }
    // ALQUILER DE PALETAS (Tenis/Pádel): 1-4
    else if (nombreServicio.includes('paletas')) {
      minCantidad = 1;
      maxCantidad = 4;
    }
    
    // Construir HTML
    const checkboxHTML = `
      <div class="form-check mb-1">
        <input class="form-check-input serv-chk" type="checkbox" value="${s.id_servicio}" id="${id}">
        <label class="form-check-label" for="${id}">${s.nombre} ($${s.precio_adicional})</label>
      </div>
    `;
    
    const selectorHTML = mostrarSelector ? `
      <div style="width:80px;">
        <input type="number" min="${minCantidad}" max="${maxCantidad}" value="${cantidadDefault}" 
               class="form-control form-control-sm serv-qty" data-serv="${s.id_servicio}" disabled>
      </div>
    ` : '';
    
    wrapper.innerHTML = checkboxHTML + selectorHTML;
    serviciosDiv.appendChild(wrapper);
  });
  
  // Asignar listeners para habilitar/deshabilitar inputs de cantidad
  document.querySelectorAll('.serv-chk').forEach(checkbox => {
    const sid = checkbox.value;
    const qtyInput = document.querySelector(`.serv-qty[data-serv="${sid}"]`);
    
    // Habilitar/deshabilitar input según checkbox
    checkbox.addEventListener('change', function() {
      if (qtyInput) {
        qtyInput.disabled = !this.checked;
        if (!this.checked) {
          qtyInput.value = qtyInput.getAttribute('min') || 1;
        }
      }
      computeAndShowTotal();
    });
  });
  
  // Listener para recalcular cuando cambia la cantidad
  document.querySelectorAll('.serv-qty').forEach(el => el.addEventListener('change', () => computeAndShowTotal()));
  const ilum = document.getElementById('usa_iluminacion');
  if(ilum) ilum.addEventListener('change', () => computeAndShowTotal());
  const pagarNow = document.getElementById('pagar_ahora');
  if(pagarNow){
    pagarNow.addEventListener('change', ()=>{
      const opts = document.getElementById('pago-options');
      if(!opts) return;
      opts.style.display = pagarNow.checked ? 'block' : 'none';
    });
  }
  // Si estamos editando una reserva, precargar servicios y cantidades desde el backend
  if(window.editingReservaId){
    try{
      const res = await fetch(`/api/reservas/${window.editingReservaId}`);
      if(res.ok){
        const rd = await res.json();
        // marcar servicios
        (rd.servicios_adicionales || []).forEach(sv => {
          const cb = document.querySelector(`#serv-${sv.id_servicio}`);
          if(cb){ cb.checked = true; }
          const qty = document.querySelector(`.serv-qty[data-serv='${sv.id_servicio}']`);
          if(qty) qty.value = sv.cantidad || 1;
        });
        computeAndShowTotal();
      }
    }catch(e){ console.warn('No se pudieron precargar servicios de la reserva en edición', e); }
  }
}

// Calcula el total mostrado en la UI (mismo criterio que backend: horas * precio_hora + iluminación + servicios)
function computeAndShowTotal(){
  const idCancha = document.getElementById('select-cancha').value;
  const horaIni = document.getElementById('hora_inicio').value;
  const horaFin = document.getElementById('hora_fin').value;
  const fechaSeleccionada = document.getElementById('fecha').value;
  const precioInput = document.getElementById('precio-total');
  const btnConfirm = document.getElementById('btn-confirmar');
  if(!precioInput) return;
  if(!idCancha || !horaIni || !horaFin){
    precioInput.value = '0.00';
    if(btnConfirm) btnConfirm.disabled = true;
    return; }
  const cancha = canchasById[idCancha] || {};
  let precioHora = parseFloat(cancha.precio_hora || 0);
  
  // Aplicar incremento del 15% para sábado (6) y domingo (0)
  if (fechaSeleccionada) {
    const fecha = new Date(fechaSeleccionada + 'T00:00:00');
    const diaSemana = fecha.getDay();
    if (diaSemana === 0 || diaSemana === 6) {
      precioHora = precioHora * 1.15; // +15%
    }
  }
  
  function timeToMin(t){ const p = t.split(':').map(x=>parseInt(x,10)); return p[0]*60 + p[1]; }
  let s = timeToMin(horaIni), e = timeToMin(horaFin);
  if(e <= s) e += 1440;
  const durHoras = (e - s) / 60.0;
  let total = (precioHora * durHoras) || 0;
  
  // Verificar si la iluminación es obligatoria (desde las 18:00)
  const horaInicioNum = timeToMin(horaIni);
  const iluminacionObligatoria = horaInicioNum >= 1080; // 18:00 = 18*60 = 1080 minutos
  
  // Buscar el checkbox de iluminación en servicios adicionales
  let ilumCheckbox = null;
  document.querySelectorAll('.serv-chk').forEach(cb => {
    const sid = parseInt(cb.value);
    const svc = serviciosById[sid];
    if(svc && svc.nombre.toLowerCase().includes('iluminación')) {
      ilumCheckbox = cb;
    }
  });
  
  // Si es desde las 18:00 o después, forzar iluminación
  if(iluminacionObligatoria) {
    if(ilumCheckbox) {
      ilumCheckbox.checked = true;
      ilumCheckbox.disabled = true;
      // La iluminación ya no tiene input de cantidad, así que no necesitamos manejarlo
    }
    // Mostrar mensaje informativo
    const msgIlum = document.getElementById('msg-iluminacion-obligatoria');
    if(msgIlum) {
      msgIlum.style.display = 'block';
    }
  } else {
    // Antes de las 18:00, es opcional
    if(ilumCheckbox) {
      ilumCheckbox.disabled = false;
    }
    const msgIlum = document.getElementById('msg-iluminacion-obligatoria');
    if(msgIlum) {
      msgIlum.style.display = 'none';
    }
  }
  // servicios
  document.querySelectorAll('#servicios-list .serv-chk:checked').forEach(cb => {
    const sid = parseInt(cb.value);
    const svc = serviciosById[sid];
    if(!svc) return;
    const qtyEl = document.querySelector(`.serv-qty[data-serv="${sid}"]`);
    // Si no existe el selector de cantidad, usar 1 (servicios sin selector como iluminación/pecheras)
    const qty = qtyEl ? Math.max(parseInt(qtyEl.min)||1, parseInt(qtyEl.value)||1) : 1;
    total += parseFloat(svc.precio_adicional || 0) * qty;
  });
  precioInput.value = total.toFixed(2);
  // habilitar botón de confirmar si hay datos mínimos (cancha + horas)
  if(btnConfirm) {
    btnConfirm.disabled = !(idCancha && horaIni && horaFin);
  }
}

document.getElementById('reserva-form').addEventListener('submit', async function(ev){
  ev.preventDefault();
  
  const resultDiv = document.getElementById('result');
  resultDiv.innerHTML = '';
  
  // Validar que la fecha no sea anterior a hoy
  const fechaSeleccionada = document.getElementById('fecha').value;
  const hoy = new Date();
  const yyyy = hoy.getFullYear();
  const mm = String(hoy.getMonth() + 1).padStart(2, '0');
  const dd = String(hoy.getDate()).padStart(2, '0');
  const fechaHoy = `${yyyy}-${mm}-${dd}`;
  
  if (fechaSeleccionada < fechaHoy) {
    resultDiv.innerHTML = `<div class="alert alert-danger">❌ No puedes reservar en fechas pasadas. Selecciona hoy o una fecha futura.</div>`;
    return;
  }
  
  // Si es hoy, validar que el horario no haya pasado
  if (fechaSeleccionada === fechaHoy) {
    const horaInicio = document.getElementById('hora_inicio').value;
    if (horaInicio) {
      const [hh, mi] = horaInicio.split(':').map(x => parseInt(x, 10));
      const minutoInicio = hh * 60 + mi;
      const horaActual = hoy.getHours();
      const minutosActual = hoy.getMinutes();
      const minutoActual = horaActual * 60 + minutosActual;
      
      if (minutoInicio < minutoActual) {
        resultDiv.innerHTML = `<div class="alert alert-danger">❌ No puedes reservar en horarios que ya pasaron. La hora actual es ${horaActual}:${String(minutosActual).padStart(2, '0')}</div>`;
        return;
      }
    }
  }
  
  // Validar que se haya seleccionado un cliente
  const idCliente = document.getElementById('select-cliente').value;
  if(!idCliente){
    resultDiv.innerHTML = `<div class="alert alert-danger">❌ Debe seleccionar un cliente</div>`;
    return;
  }
  
  // MOSTRAR MODAL DE RESUMEN antes de confirmar
  mostrarResumenReserva();
});

function mostrarResumenReserva(){
  // Obtener todos los datos del formulario
  const idCliente = parseInt(document.getElementById('select-cliente').value);
  const idCancha = parseInt(document.getElementById('select-cancha').value);
  const idDeporte = parseInt(document.getElementById('select-deporte').value);
  const fechaSeleccionada = document.getElementById('fecha').value;
  const horaInicio = document.getElementById('hora_inicio').value;
  const horaFin = document.getElementById('hora_fin').value;
  const precioTotal = document.getElementById('precio-total').value;
  
  // Buscar nombres
  const cliente = clientesAll.find(c => c.id_cliente === idCliente);
  const deporte = deportesById[idDeporte];
  const cancha = canchasById[idCancha];
  
  // Llenar el resumen
  document.getElementById('resumen-cliente').textContent = cliente ? `${cliente.nombre} ${cliente.apellido} (DNI: ${cliente.dni})` : '-';
  document.getElementById('resumen-deporte').textContent = deporte ? deporte.nombre : '-';
  document.getElementById('resumen-cancha').textContent = cancha ? cancha.nombre : '-';
  
  // Formatear fecha
  const [year, month, day] = fechaSeleccionada.split('-');
  document.getElementById('resumen-fecha').textContent = `${day}/${month}/${year}`;
  document.getElementById('resumen-horario').textContent = `${horaInicio} - ${horaFin}`;
  
  // Servicios
  const serviciosSeleccionados = [];
  document.querySelectorAll('#servicios-list .serv-chk:checked').forEach(cb => {
    const sid = parseInt(cb.value);
    const svc = serviciosById[sid];
    if(svc){
      const qtyEl = document.querySelector(`.serv-qty[data-serv="${sid}"]`);
      const qty = qtyEl ? Math.max(parseInt(qtyEl.min)||1, parseInt(qtyEl.value)||1) : 1;
      serviciosSeleccionados.push(`${svc.nombre} x${qty} - $${(parseFloat(svc.precio_adicional) * qty).toFixed(2)}`);
    }
  });
  
  document.getElementById('resumen-servicios').innerHTML = serviciosSeleccionados.length > 0 
    ? serviciosSeleccionados.join('<br>') 
    : '<span class="text-muted">Sin servicios adicionales</span>';
  
  document.getElementById('resumen-total').textContent = `$${parseFloat(precioTotal).toLocaleString('es-AR', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
  
  // Mostrar modal SIN BACKDROP para evitar bloqueo
  const modalEl = document.getElementById('modalResumen');
  
  // Destruir instancia previa si existe
  const prevInstance = bootstrap.Modal.getInstance(modalEl);
  if(prevInstance) {
    prevInstance.dispose();
  }
  
  // Crear nueva instancia SIN backdrop
  const modal = new bootstrap.Modal(modalEl, {
    backdrop: false,  // CLAVE: Sin backdrop para evitar bloqueo
    keyboard: true,
    focus: true
  });
  
  modal.show();
  
  // Asegurar que el modal se scrollee al inicio
  setTimeout(() => {
    const modalBody = modalEl.querySelector('.modal-body');
    if(modalBody) modalBody.scrollTop = 0;
    // Forzar z-index del modal
    modalEl.style.zIndex = '9999';
  }, 150);
}

// Evento del botón de confirmación final en el modal (usando delegación)
document.addEventListener('click', async function(e){
  if(e.target && (e.target.id === 'btn-confirmar-final' || e.target.closest('#btn-confirmar-final'))){
    e.preventDefault();
    e.stopPropagation();
    console.log('✅ Botón confirmar clickeado');
    
    // Cerrar modal
    const modalEl = document.getElementById('modalResumen');
    const modal = bootstrap.Modal.getInstance(modalEl);
    if(modal) modal.hide();
  
  const resultDiv = document.getElementById('result');
  resultDiv.innerHTML = '';
  
  const fechaSeleccionada = document.getElementById('fecha').value;
  
  const payload = {
    id_cliente: parseInt(document.getElementById('select-cliente').value),
    id_cancha: parseInt(document.getElementById('select-cancha').value),
    fecha_reserva: fechaSeleccionada,
    hora_inicio: document.getElementById('hora_inicio').value,
    hora_fin: document.getElementById('hora_fin').value,
    usa_iluminacion: document.getElementById('usa_iluminacion') ? document.getElementById('usa_iluminacion').checked : false,
    servicios_adicionales: []
  };

  // recoger servicios con cantidad
  document.querySelectorAll('#servicios-list .serv-chk:checked').forEach(cb => {
    const sid = parseInt(cb.value);
    const qtyEl = document.querySelector(`.serv-qty[data-serv="${sid}"]`);
    // Si no existe el selector de cantidad, usar 1 (servicios sin selector como iluminación/pecheras)
    const qty = qtyEl ? Math.max(parseInt(qtyEl.min)||1, parseInt(qtyEl.value)||1) : 1;
    payload.servicios_adicionales.push({id_servicio: sid, cantidad: qty});
  });

  // antes de enviar, comprobar disponibilidad vía endpoint check
  const checkUrl = `/api/reservas/check?id_cancha=${payload.id_cancha}&fecha_reserva=${payload.fecha_reserva}&hora_inicio=${payload.hora_inicio}&hora_fin=${payload.hora_fin}`;
  const check = await fetchJson(checkUrl);
  if(!check || !check.available){
    resultDiv.innerHTML = `<div class="alert alert-warning">No disponible: ${check && check.reason ? check.reason : 'ocupado o error en la validación'}</div>`;
    return;
  }

  const res = await fetch(API_RESERVAS, {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify(payload)
  });
  
  if(res.status === 201){
    const data = await res.json();
    resultDiv.innerHTML = `<div class="alert alert-success">
      <h5 class="alert-heading mb-2">✅ ¡Reserva creada con éxito!</h5>
      <hr>
      <p class="mb-1"><strong>ID de Reserva:</strong> ${data.id_reserva}</p>
      <p class="mb-1"><strong>Precio Total:</strong> $${parseFloat(data.precio_total).toLocaleString('es-AR', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</p>
      <p class="mb-0"><strong class="text-primary">⚠️ Importante:</strong> El pago debe realizarse de manera presencial el día de la reserva.</p>
    </div>`;
    
    // Si estábamos en modo edición, borrar la reserva original
    if(window.editingReservaId){
      try{
        const del = await fetch(`/api/reservas/${window.editingReservaId}`, {method: 'DELETE'});
        if(del.ok){
          resultDiv.innerHTML += `<div class="alert alert-info mt-2">Reserva original (ID: ${window.editingReservaId}) eliminada tras editar.</div>`;
        } else {
          resultDiv.innerHTML += `<div class="alert alert-warning mt-2">No se pudo eliminar la reserva original (ID: ${window.editingReservaId}).</div>`;
        }
      }catch(e){
        resultDiv.innerHTML += `<div class="alert alert-warning mt-2">Error al eliminar reserva original.</div>`;
      }
      window.editingReservaId = null;
    }
  } else if(res.status === 409){
    const err = await res.json();
    resultDiv.innerHTML = `<div class="alert alert-warning">Conflicto: ${err.error}</div>`;
  } else {
    const err = await res.json();
    resultDiv.innerHTML = `<div class="alert alert-danger">Error: ${err.error || 'Error al crear la reserva'}</div>`;
  }
  
  // Resetear formulario
  document.getElementById('reserva-form').reset();
  document.getElementById('hora_fin').value = '';
  onCanchaFechaChange();
  
  } // Cierre del if del event delegation
});

if(document.getElementById('btn-reset')){
  document.getElementById('btn-reset').addEventListener('click', function(){
    document.getElementById('reserva-form').reset();
    document.getElementById('result').innerHTML = '';
  });
}

// Inicializar selects al cargar la página
document.addEventListener('DOMContentLoaded', function() {
  loadSelects();
});

// --- Nuevas funciones para mostrar reservas y slots ---
async function onCanchaFechaChange(){
  const idCancha = document.getElementById('select-cancha').value;
  const fecha = document.getElementById('fecha').value;
  const slotsDiv = document.getElementById('slots-list');
  const slotsContainer = document.getElementById('slots-container');
  
  if(slotsDiv) slotsDiv.innerHTML = '';
  
  // If no cancha selected or date, hide slots UI and return
  if(!idCancha || !fecha){
    if(slotsDiv) slotsDiv.style.display = 'none';
    if(slotsContainer) slotsContainer.style.display = 'none';
    const slotsMsg = document.getElementById('slots-msg');
    if(slotsMsg) slotsMsg.style.display = 'block';
    return;
  }

  // obtener reservas existentes para marcar horarios ocupados
  const reservas = await fetchJson(`${API_RESERVAS}?id_cancha=${idCancha}&fecha_reserva=${fecha}`) || [];

  // obtener reservas existentes (ya realizado arriba) y generar franjas horarias
  // Generamos franjas por hora (60 minutos) desde 08:00 hasta 22:00 (terminan a las 23:00)
  // Nota: simplificamos y no dependemos de un endpoint de 'horarios' en el servidor
  const horarios = []; // no usamos horarios del servidor; generamos la franja por defecto
  const SLOT_START_MIN = 8 * 60; // 08:00
  const SLOT_END_LIMIT = 23 * 60; // 23:00 (hora límite de finalización)

  // Determinar si la fecha seleccionada es HOY para filtrar horarios pasados
  const fechaSeleccionada = document.getElementById('fecha').value;
  const hoy = new Date();
  const yyyy = hoy.getFullYear();
  const mm = String(hoy.getMonth() + 1).padStart(2, '0');
  const dd = String(hoy.getDate()).padStart(2, '0');
  const fechaHoy = `${yyyy}-${mm}-${dd}`;
  const esHoy = (fechaSeleccionada === fechaHoy);
  
  // Si es hoy, calcular minutos desde medianoche de la hora actual
  let minutoActual = 0;
  if (esHoy) {
    const horaActual = hoy.getHours();
    const minutosActual = hoy.getMinutes();
    minutoActual = horaActual * 60 + minutosActual;
    console.log(`Es hoy. Hora actual: ${horaActual}:${minutosActual} (${minutoActual} minutos)`);
  }

  // helper (moved to module scope)

  // preparar reservas existentes en minutos
  const reservasIntervals = (reservas || []).map(r => {
    let rs = timeStrToMin(r.hora_inicio);
    let re = timeStrToMin(r.hora_fin);
    if(re <= rs) re += 1440; // cruza medianoche
    return {start: rs, end: re};
  });
  // show slots container
  if(slotsDiv) slotsDiv.style.display = 'flex';
  if(slotsContainer) slotsContainer.style.display = 'flex';
  const slotsMsg = document.getElementById('slots-msg');
  if(slotsMsg) slotsMsg.style.display = 'none';

  // Simpler slot strategy: create 1-hour slots every 60 minutes from 08:00 up to 22:00 (so they end by 23:00)
  const SLOT_DURATION = 60; // fixed duration in minutes for slots
  const STEP = 60; // one hour steps as requested
  const maxStartGlobal = SLOT_END_LIMIT - SLOT_DURATION; // latest allowed start so it finishes by 23:00

  if(horarios.length === 0){
    // si no hay horarios definidos, mostrar la franja completa 08:00-23:00 en pasos de 1h
    for(let m = SLOT_START_MIN; m <= maxStartGlobal; m += STEP){
      // Si es hoy, solo mostrar slots que NO hayan pasado
      if (esHoy && m < minutoActual) {
        continue; // Saltar este slot porque ya pasó
      }
      addSlotMinutes(m, reservasIntervals, slotsDiv, idCancha, SLOT_DURATION, esHoy, minutoActual);
    }
  } else {
    for(const h of horarios){
      if(h.disponible_para_fecha === false) continue;
      const startMin = timeStrToMin(h.hora_inicio);
      let endMin = timeStrToMin(h.hora_fin);
      if(endMin <= startMin) endMin += 1440; // cruza medianoche
      // intersect horario with 08:00 - 23:00 window
      const windowStart = Math.max(SLOT_START_MIN, startMin);
      const windowEnd = Math.min(SLOT_END_LIMIT, endMin);
      const lastStart = windowEnd - SLOT_DURATION;
      for(let m = windowStart; m <= lastStart; m += STEP){
        // Si es hoy, solo mostrar slots que NO hayan pasado
        if (esHoy && m < minutoActual) {
          continue;
        }
        if(m <= maxStartGlobal) addSlotMinutes(m, reservasIntervals, slotsDiv, idCancha, SLOT_DURATION, esHoy, minutoActual);
      }
    }
  }
}

function addSlotMinutes(startMin, reservasIntervals, slotsDiv, idCancha, slotDuration = 60, esHoy = false, minutoActual = 0){
  // slotDuration default 60 minutes (fixed hourly slots)
  const dur = parseInt(slotDuration, 10) || 60;
  const slotStart = startMin;
  const slotEnd = slotStart + dur;
  const slotLabel = `${fmtMin(slotStart)} - ${fmtMin(slotEnd)}`;

  // contenedor del slot (botón + badge)
  const wrapper = document.createElement('div');
  wrapper.className = 'd-flex align-items-center gap-2 mb-1';

  const slotEl = document.createElement('button');
  slotEl.type = 'button';
  slotEl.className = 'btn btn-sm';
  slotEl.style.minWidth = '160px';
  slotEl.textContent = slotLabel;

  // badge que indica estado
  const badge = document.createElement('span');
  badge.className = 'badge align-self-start';
  badge.style.marginLeft = '6px';

  // determinar si está ocupado
  const ocupado = reservasIntervals.some(r => intervalsOverlap(slotStart, slotEnd, r.start, r.end));
  const maxSelectable = 23 * 60; // 23:00 end limit
  if(ocupado){
    slotEl.className += ' btn-outline-danger disabled';
    badge.className += ' bg-danger';
    badge.textContent = 'Ocupado';
  } else if(slotEnd > maxSelectable){
    // slot que finalizaría después de las 23:00 — no seleccionable
    slotEl.className += ' btn-outline-secondary disabled';
    badge.className += ' bg-secondary';
    badge.textContent = 'No seleccionable';
  } else {
    slotEl.className += ' btn-outline-success';
    badge.className += ' bg-success';
    badge.textContent = 'Disponible';
    slotEl.addEventListener('click', ()=>{
      // rellenar inputs ocultos (hora de inicio y fin). Si el start es >=1440, restar 1440 para el input del mismo día
      const displayStart = slotStart % 1440;
      const displayEnd = slotEnd % 1440;
      const hIni = fmtMin(displayStart);
      const hFin = fmtMin(displayEnd);
      const horaIniInput = document.getElementById('hora_inicio');
      const horaFinInput = document.getElementById('hora_fin');
      if(horaIniInput) horaIniInput.value = hIni;
      if(horaFinInput) horaFinInput.value = hFin;
      // marcar visualmente la selección
      document.querySelectorAll('#slots-list button').forEach(b => b.classList.remove('active'));
      slotEl.classList.add('active');
      // ocultar panel de selección (usamos el formulario principal para confirmar)
  // clear any legacy selected-slot element if present
  const selDiv = document.getElementById('selected-slot');
  if(selDiv) selDiv.innerHTML = '';
      // desplazar al formulario para que el usuario pueda completar datos y reservar
      const form = document.getElementById('reserva-form');
      if(form) form.scrollIntoView({behavior:'smooth'});
      // recalcular total ahora que se seleccionó un horario
      computeAndShowTotal();
    });
  }

  wrapper.appendChild(slotEl);
  wrapper.appendChild(badge);
  slotsDiv.appendChild(wrapper);
}
