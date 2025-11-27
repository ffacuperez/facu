// JS para la gestión ABMC de Deportes y Servicios
const API_DEPORTES = '/api/deportes';

async function fetchJson(url, opts){
  try{ const r = await fetch(url, opts); if(!r.ok) throw r; return await r.json(); }catch(e){ return null; }
}

async function loadDeportes(){
  const res = await fetchJson(API_DEPORTES);
  const tbody = document.querySelector('#deportes-table tbody');
  tbody.innerHTML = '';
  if(!res || res.length === 0){
    tbody.innerHTML = '<tr><td colspan="5" class="text-muted">No hay deportes definidos</td></tr>';
    return;
  }
  res.forEach(d => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${d.id_deporte}</td>
      <td>
        ${d.nombre}
        <div class="small text-muted svc-count" data-id="${d.id_deporte}">Servicios: <span class="count-num">0</span></div>
      </td>
  <td>${d.duracion_minutos}</td>
      <td>
        <div class="svc-list text-muted small" data-id="${d.id_deporte}"></div>
      </td>
      <td>
        <button class="btn btn-sm btn-secondary btn-edit" data-id="${d.id_deporte}">Editar</button>
        <button class="btn btn-sm btn-danger btn-delete" data-id="${d.id_deporte}">Eliminar</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
  document.querySelectorAll('.btn-edit').forEach(b => b.addEventListener('click', onEdit));
  document.querySelectorAll('.btn-delete').forEach(b => b.addEventListener('click', onDelete));
  // poblar lista legible de servicios por deporte en cada fila
  document.querySelectorAll('.svc-list').forEach(async el => {
    const id = el.dataset.id;
    const svcs = await fetchJson(`${API_DEPORTES}/${id}/servicios`);
    if(svcs && svcs.length){
      el.textContent = svcs.map(s => `${s.nombre} $${s.precio_adicional}`).join(' • ');
      // Actualizar contador
      const countSpan = document.querySelector(`.svc-count[data-id="${id}"] .count-num`);
      if(countSpan) countSpan.textContent = svcs.length;
    } else {
      el.textContent = 'Sin servicios';
      // Actualizar contador a 0
      const countSpan = document.querySelector(`.svc-count[data-id="${id}"] .count-num`);
      if(countSpan) countSpan.textContent = '0';
    }
  });
}

async function onDelete(e){
  const id = e.target.dataset.id;
  if(!confirm('Eliminar deporte?')) return;
  const r = await fetchJson(`${API_DEPORTES}/${id}`, { method: 'DELETE' });
  if(r && !r.error) loadDeportes(); else alert(r && r.error ? r.error : 'Error eliminando');
}

async function onEdit(e){
  const id = e.target.dataset.id;
  const r = await fetchJson(`${API_DEPORTES}/${id}`);
  if(!r) return alert('No se pudo cargar deporte');
  document.getElementById('editingId').value = r.id_deporte;
  document.getElementById('nombre').value = r.nombre;
  document.getElementById('duracion_minutos').value = r.duracion_minutos;
  
  // Cargar servicios existentes para poder modificarlos
  const svcArea = document.getElementById('new-services');
  svcArea.innerHTML = '';
  (r.servicios||[]).forEach(s => {
    const row = document.createElement('div');
    row.className = 'd-flex gap-2 mb-2 svc-row';
    row.innerHTML = `<input type="text" class="form-control form-control-sm new-svc-name" value="${s.nombre}" placeholder="Nombre del servicio">` +
                    `<input type="number" step="0.01" min="0" class="form-control form-control-sm new-svc-price" value="${s.precio_adicional}" placeholder="Precio">` +
                    `<input type="hidden" class="svc-id" value="${s.id_servicio}">` +
                    `<button type="button" class="btn btn-sm btn-danger btn-remove-svc">X</button>`;
    svcArea.appendChild(row);
  });
  
  // Agregar una fila vacía para nuevos servicios
  const emptyRow = document.createElement('div');
  emptyRow.className = 'd-flex gap-2 mb-2 svc-row';
  emptyRow.innerHTML = `<input type="text" class="form-control form-control-sm new-svc-name" placeholder="Nuevo servicio (opcional)">` +
                       `<input type="number" step="0.01" min="0" class="form-control form-control-sm new-svc-price" placeholder="Precio">` +
                       `<button type="button" class="btn btn-sm btn-danger btn-remove-svc">X</button>`;
  svcArea.appendChild(emptyRow);
  
  document.getElementById('btn-submit').textContent = 'Actualizar';
  const mainTitle = document.getElementById('main-title');
  if(mainTitle) mainTitle.textContent = 'Editar deporte';
}

document.getElementById('deporte-form').addEventListener('submit', async function(ev){
  ev.preventDefault();
  const editingId = document.getElementById('editingId').value;
  const nombre = document.getElementById('nombre').value.trim();
  const duracion = parseInt(document.getElementById('duracion_minutos').value) || 60;
  
  // Validaciones
  if(!nombre){
    alert('El nombre del deporte es obligatorio');
    return;
  }
  if(duracion <= 0){
    alert('La duración debe ser mayor a 0 minutos');
    return;
  }
  
  const payload = {
    nombre: nombre,
    duracion_minutos: duracion
  };
  
  // Incluir servicios tanto al crear como al editar
  payload.servicios = Array.from(document.querySelectorAll('#new-services .svc-row')).map(row => {
    const idServicioInput = row.querySelector('.svc-id');
    const nombre = (row.querySelector('.new-svc-name') && row.querySelector('.new-svc-name').value || '').trim();
    const precio = (row.querySelector('.new-svc-price') && row.querySelector('.new-svc-price').value || '').trim();
    
    // Validar que el precio no sea negativo
    if(precio && parseFloat(precio) < 0){
      alert('El precio de los servicios no puede ser negativo');
      return null;
    }
    
    if(!nombre) return null;
    
    const servicioData = { nombre, precio_adicional: precio };
    
    // Si estamos editando y el servicio tiene ID, incluirlo para actualizar
    if(editingId && idServicioInput){
      servicioData.id_servicio = parseInt(idServicioInput.value);
    }
    
    return servicioData;
  }).filter(x => x);
  
  let res;
  if(editingId){
    // Al editar, enviar servicios para que el backend los actualice
    res = await fetchJson(`${API_DEPORTES}/${editingId}`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) });
  } else {
    res = await fetchJson(API_DEPORTES, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) });
  }
  if(res && !res.error){ resetForm(); loadDeportes(); } else { alert(res && res.error ? res.error : 'Error guardando deporte'); }
});

function resetForm(){
  document.getElementById('editingId').value = '';
  document.getElementById('deporte-form').reset();
  document.getElementById('btn-submit').textContent = 'Guardar';
  const mainTitle = document.getElementById('main-title');
  if(mainTitle) mainTitle.textContent = 'Registro de un nuevo deporte';
  // reset services area to a single empty row
  const svcArea = document.getElementById('new-services');
  svcArea.innerHTML = '';
  const row = document.createElement('div');
  row.className = 'd-flex gap-2 mb-2 svc-row';
  row.innerHTML = '<input type="text" class="form-control form-control-sm new-svc-name" placeholder="Nombre del servicio">' +
                  '<input type="number" step="0.01" min="0" class="form-control form-control-sm new-svc-price" placeholder="Precio (ej: 150.00)">' +
                  '<button type="button" class="btn btn-sm btn-danger btn-remove-svc">X</button>';
  svcArea.appendChild(row);
}
document.getElementById('btn-reset').addEventListener('click', resetForm);

// Inicializar
loadDeportes();


async function onServicios(e){
  const id = e.target.dataset.id;
  // Obtener servicios existentes
  const svcList = await fetchJson(`${API_DEPORTES}/${id}/servicios`);
  let msg = `Servicios para deporte ${id}:\n`;
  (svcList||[]).forEach(s => msg += `${s.id_servicio}: ${s.nombre} — $${s.precio_adicional}\n`);
  msg += '\n¿Desea agregar un servicio nuevo? (OK = sí)';
  if(confirm(msg)){
    const nombre = prompt('Nombre del servicio');
    if(!nombre) return;
    const precio = prompt('Precio (ej: 150.00)');
    if(!precio) return;
    const body = { nombre, precio_adicional: precio };
    const res = await fetchJson(`${API_DEPORTES}/${id}/servicios`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body) });
    if(res && res.id_servicio) alert('Servicio creado'); else alert((res && res.error) ? res.error : 'Error creando servicio');
    loadDeportes();
  }
}

// agregar nuevo row de servicio en el form principal
document.getElementById('btn-add-service').addEventListener('click', function(){
  const svcArea = document.getElementById('new-services');
  const row = document.createElement('div');
  row.className = 'd-flex gap-2 mb-2 svc-row';
  row.innerHTML = '<input type="text" class="form-control form-control-sm new-svc-name" placeholder="Nombre del servicio">' +
                  '<input type="number" step="0.01" min="0" class="form-control form-control-sm new-svc-price" placeholder="Precio (ej: 150.00)">' +
                  '<button type="button" class="btn btn-sm btn-danger btn-remove-svc">X</button>';
  svcArea.appendChild(row);
});

// delegado para remover filas de servicio (tanto del form como en edición)
document.addEventListener('click', async function(ev){
  if(ev.target && ev.target.classList && ev.target.classList.contains('btn-remove-svc')){
    const row = ev.target.closest('.svc-row');
    if(!row) return;
    
    // Si la fila tiene un servicio existente (con ID), preguntar si desea eliminarlo de la BD
    const idServicioInput = row.querySelector('.svc-id');
    if(idServicioInput && idServicioInput.value){
      const idServicio = parseInt(idServicioInput.value);
      const idDeporte = document.getElementById('editingId').value;
      
      if(confirm('¿Desea eliminar este servicio permanentemente de la base de datos?')){
        // Eliminar del backend
        const res = await fetchJson(`${API_DEPORTES}/${idDeporte}/servicios/${idServicio}`, { method: 'DELETE' });
        if(res && !res.error){
          row.remove();
          alert('Servicio eliminado correctamente');
          loadDeportes(); // Recargar lista
        } else {
          alert(res && res.error ? res.error : 'Error al eliminar servicio');
        }
      }
    } else {
      // Si es una fila nueva sin ID, simplemente quitarla del DOM
      row.remove();
    }
  }
});
