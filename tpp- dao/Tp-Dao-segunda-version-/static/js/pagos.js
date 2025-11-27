// pagos.js
// Gestión de pagos de reservas
const API_RESERVAS = '/api/reservas';
const API_METODOS = '/api/metodos';

async function fetchJson(url, opts){
  try{ 
    const r = await fetch(url, opts); 
    if(!r.ok) return null; 
    return await r.json(); 
  }catch(e){ 
    return null; 
  }
}

let reservasPendientes = [];
let metodosPago = [];

async function init(){
  // Cargar métodos de pago
  metodosPago = await fetchJson(API_METODOS) || [];
  const selMetodo = document.getElementById('select-metodo');
  metodosPago.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m.id_metodo;
    opt.textContent = m.nombre;
    selMetodo.appendChild(opt);
  });
  
  // Cargar reservas pendientes
  await loadReservasPendientes();
  
  // Cargar historial de pagos
  await renderPagosTable();
}

async function loadReservasPendientes(){
  const allReservas = await fetchJson(API_RESERVAS) || [];
  
  // Filtrar solo las que no tienen pago (estado Pendiente o Confirmada)
  reservasPendientes = allReservas.filter(r => {
    // Verificar si tiene pago registrado
    return !r.pago || !r.pago.id_pago;
  });
  
  const selReserva = document.getElementById('select-reserva');
  selReserva.innerHTML = '<option value="">Seleccionar reserva...</option>';
  
  if(reservasPendientes.length === 0){
    selReserva.innerHTML = '<option value="">No hay reservas pendientes de pago</option>';
    return;
  }
  
  reservasPendientes.forEach(r => {
    const cliente = (r.cliente_nombre || '') + ' ' + (r.cliente_apellido || '');
    const opt = document.createElement('option');
    opt.value = r.id_reserva;
    opt.dataset.precio = r.precio_total;
    opt.textContent = `#${r.id_reserva} - ${cliente} - ${r.fecha_reserva} ${r.hora_inicio} - $${r.precio_total}`;
    selReserva.appendChild(opt);
  });
}

// Cuando se selecciona una reserva, llenar el monto automáticamente
document.addEventListener('DOMContentLoaded', function(){
  init();
  
  document.getElementById('select-reserva').addEventListener('change', function(){
    const selectedOpt = this.options[this.selectedIndex];
    const precio = selectedOpt.dataset.precio || 0;
    document.getElementById('monto').value = parseFloat(precio).toFixed(2);
  });
  
  // Form submit
  document.getElementById('pago-form').addEventListener('submit', async function(ev){
    ev.preventDefault();
    
    const resultDiv = document.getElementById('result');
    resultDiv.innerHTML = '';
    
    const idReserva = document.getElementById('select-reserva').value;
    const idMetodo = document.getElementById('select-metodo').value;
    const monto = parseFloat(document.getElementById('monto').value);
    
    if(!idReserva || !idMetodo || !monto || monto < 0){
      resultDiv.innerHTML = '<div class="alert alert-danger">Debe completar todos los campos correctamente</div>';
      return;
    }
    
    // Registrar el pago
    const payload = {
      id_metodo: parseInt(idMetodo),
      monto: monto
    };
    
    const res = await fetch(`${API_RESERVAS}/${idReserva}/pagar`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload)
    });
    
    if(res.ok){
      const data = await res.json();
      resultDiv.innerHTML = `<div class="alert alert-success">
        ✅ Pago registrado correctamente. ID de Pago: ${data.id_pago}
      </div>`;
      
      // Resetear formulario
      this.reset();
      document.getElementById('monto').value = '';
      
      // Recargar listas
      await loadReservasPendientes();
      await renderPagosTable();
    } else {
      const err = await res.json();
      resultDiv.innerHTML = `<div class="alert alert-danger">Error: ${err.error || 'No se pudo registrar el pago'}</div>`;
    }
  });
});

async function renderPagosTable(){
  const placeholder = document.getElementById('pagos-table-placeholder');
  placeholder.innerHTML = '<div class="text-muted">Cargando...</div>';

  const reservas = await fetchJson(API_RESERVAS) || [];
  
  // Filtrar solo las que tienen pago
  const reservasPagadas = reservas.filter(r => r.pago && r.pago.id_pago);

  if(reservasPagadas.length === 0){
    placeholder.innerHTML = '<div class="alert alert-info">No hay pagos registrados aún</div>';
    return;
  }

  const table = document.createElement('table');
  table.className = 'table table-striped';
  table.innerHTML = `
    <thead>
      <tr>
        <th>ID Pago</th>
        <th>ID Reserva</th>
        <th>Cliente</th>
        <th>Fecha Reserva</th>
        <th>Método</th>
        <th>Monto</th>
        <th>Fecha Pago</th>
      </tr>
    </thead>
    <tbody></tbody>
  `;
  const tbody = table.querySelector('tbody');

  reservasPagadas.forEach(r => {
    const tr = document.createElement('tr');
    const cliente = (r.cliente_nombre || '') + ' ' + (r.cliente_apellido || '');
    const fechaPago = r.pago.fecha_pago ? new Date(r.pago.fecha_pago).toLocaleString('es-AR') : '-';
    
    tr.innerHTML = `
      <td>${r.pago.id_pago}</td>
      <td>${r.id_reserva}</td>
      <td>${cliente}</td>
      <td>${r.fecha_reserva} ${r.hora_inicio}</td>
      <td>${r.pago.metodo_nombre || '-'}</td>
      <td>$${parseFloat(r.pago.monto).toFixed(2)}</td>
      <td>${fechaPago}</td>
    `;
    tbody.appendChild(tr);
  });

  placeholder.innerHTML = '';
  placeholder.appendChild(table);
}
    <td colspan="8">
      <div class="d-flex gap-2 align-items-center">
        <div>
          <label class="form-label mb-0">Método:</label>
          <select id="pay-metodo" class="form-select form-select-sm">
            <option value="">Seleccionar método...</option>
          </select>
        </div>
        <div>
          <label class="form-label mb-0">Monto:</label>
          <input id="pay-monto" class="form-control form-control-sm" style="width:120px;" value="${reserva.precio_total}">
        </div>
        <div class="mt-2">
          <button id="pay-confirm" class="btn btn-sm btn-primary">Confirmar pago</button>
          <button id="pay-cancel" class="btn btn-sm btn-secondary">Cancelar</button>
        </div>
      </div>
    </td>
  `;

  // insertar después de la fila original
  tr.parentNode.insertBefore(payTr, tr.nextSibling);

  // poblar select de metodos
  (async ()=>{
    const metodos = await fetchJson(API_METODOS) || [];
    const sel = payTr.querySelector('#pay-metodo');
    metodos.forEach(m => {
      const opt = document.createElement('option'); opt.value = m.id_metodo; opt.textContent = m.nombre; sel.appendChild(opt);
    });
  })();

  payTr.querySelector('#pay-cancel').addEventListener('click', ()=> payTr.remove());
  payTr.querySelector('#pay-confirm').addEventListener('click', async ()=>{
    const idMetodo = parseInt(payTr.querySelector('#pay-metodo').value);
    const monto = parseFloat(payTr.querySelector('#pay-monto').value);
    if(!idMetodo){ alert('Seleccione método'); return; }
    try{
      const res = await fetch(`${API_RESERVAS}/${reserva.id_reserva}/pagar`, {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({id_metodo: idMetodo, monto: monto})});
      if(res.status === 201){
        alert('Pago registrado');
        payTr.remove();
        renderPagosTable();
      } else {
        const err = await res.json();
        alert('Error: ' + (err.error || ''));
      }
    }catch(e){ alert('Error de red'); }
  });
}

// inicializar
document.addEventListener('DOMContentLoaded', ()=>{
  renderPagosTable();
});
