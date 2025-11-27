// JS para la gestión ABMC de Canchas
const API_CANCHAS = '/api/canchas';
const API_DEPORTES = '/api/deportes';

let deportesData = [];
let canchasData = [];

async function fetchJson(url, opts){
  try{ 
    const r = await fetch(url, opts); 
    if(!r.ok) throw r; 
    return await r.json(); 
  }catch(e){ 
    return null; 
  }
}

async function init(){
  // Cargar deportes
  deportesData = await fetchJson(API_DEPORTES) || [];
  const selDeporte = document.getElementById('id_deporte');
  const filterDeporte = document.getElementById('filter-deporte');
  
  deportesData.forEach(d => {
    const opt1 = document.createElement('option');
    opt1.value = d.id_deporte;
    opt1.textContent = d.nombre;
    selDeporte.appendChild(opt1);
    
    const opt2 = document.createElement('option');
    opt2.value = d.id_deporte;
    opt2.textContent = d.nombre;
    filterDeporte.appendChild(opt2);
  });
  
  // Cargar canchas
  await loadCanchas();
  
  // Event listeners
  document.getElementById('show-inactivos').addEventListener('change', loadCanchas);
  document.getElementById('filter-deporte').addEventListener('change', loadCanchas);
}

async function loadCanchas(){
  const includeInactive = document.getElementById('show-inactivos').checked;
  const filterDeporte = document.getElementById('filter-deporte').value;
  
  const url = includeInactive ? `${API_CANCHAS}?all=true` : API_CANCHAS;
  const res = await fetchJson(url);
  const tbody = document.querySelector('#canchas-table tbody');
  tbody.innerHTML = '';
  
  if(!res || res.length === 0){
    tbody.innerHTML = '<tr><td colspan="8" class="text-muted">No hay canchas definidas</td></tr>';
    return;
  }
  
  canchasData = res;
  
  // Filtrar por deporte si está seleccionado
  let filtered = res;
  if(filterDeporte){
    filtered = res.filter(c => String(c.id_deporte) === String(filterDeporte));
  }
  
  if(filtered.length === 0){
    tbody.innerHTML = '<tr><td colspan="8" class="text-muted">No hay canchas con el filtro seleccionado</td></tr>';
    return;
  }
  
  filtered.forEach(c => {
    const deporteNombre = c.deporte ? c.deporte.nombre : (c.tipo_deporte || '-');
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${c.id_cancha}</td>
      <td>${c.nombre}</td>
      <td>${deporteNombre}</td>
      <td>${c.superficie || '-'}</td>
      <td>$${parseFloat(c.precio_hora || 0).toFixed(2)}</td>
      <td>${c.iluminacion ? 'Sí' : 'No'}</td>
      <td>${c.activa ? '<span class="badge bg-success">Activa</span>' : '<span class="badge bg-secondary">Inactiva</span>'}</td>
      <td>
        <button class="btn btn-sm btn-secondary btn-edit" data-id="${c.id_cancha}">Editar</button>
        <button class="btn btn-sm btn-danger btn-delete" data-id="${c.id_cancha}">Eliminar</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
  
  document.querySelectorAll('.btn-edit').forEach(b => b.addEventListener('click', onEdit));
  document.querySelectorAll('.btn-delete').forEach(b => b.addEventListener('click', onDelete));
}

async function onEdit(e){
  const id = e.target.dataset.id;
  const r = await fetchJson(`${API_CANCHAS}/${id}`);
  if(!r) return alert('No se pudo cargar cancha');
  
  document.getElementById('editingId').value = r.id_cancha;
  document.getElementById('nombre').value = r.nombre;
  document.getElementById('id_deporte').value = r.id_deporte || '';
  document.getElementById('superficie').value = r.superficie || '';
  document.getElementById('precio_hora').value = r.precio_hora || '';
  document.getElementById('iluminacion').checked = r.iluminacion || false;
  document.getElementById('activa').checked = r.activa !== false;
  
  document.getElementById('btn-submit').textContent = 'Actualizar';
  const mainTitle = document.getElementById('main-title');
  if(mainTitle) mainTitle.textContent = 'Editar cancha';
}

async function onDelete(e){
  const id = e.target.dataset.id;
  if(!confirm('¿Eliminar cancha?')) return;
  const r = await fetchJson(`${API_CANCHAS}/${id}`, { method: 'DELETE' });
  if(r && !r.error) {
    loadCanchas();
  } else {
    alert(r && r.error ? r.error : 'Error eliminando');
  }
}

document.getElementById('cancha-form').addEventListener('submit', async function(ev){
  ev.preventDefault();
  
  const nombre = document.getElementById('nombre').value.trim();
  const idDeporte = document.getElementById('id_deporte').value;
  const superficie = document.getElementById('superficie').value.trim();
  const precioHora = parseFloat(document.getElementById('precio_hora').value);
  
  // Validaciones
  if(!nombre){
    alert('El nombre es obligatorio');
    return;
  }
  if(!idDeporte){
    alert('Debe seleccionar un deporte');
    return;
  }
  if(!precioHora || precioHora < 0){
    alert('El precio por hora debe ser mayor o igual a 0');
    return;
  }
  
  const editingId = document.getElementById('editingId').value;
  const payload = {
    nombre: nombre,
    id_deporte: parseInt(idDeporte),
    superficie: superficie,
    precio_hora: precioHora,
    iluminacion: document.getElementById('iluminacion').checked,
    activa: document.getElementById('activa').checked,
  };
  
  let res;
  if(editingId){
    res = await fetchJson(`${API_CANCHAS}/${editingId}`, { 
      method: 'PUT', 
      headers: {'Content-Type':'application/json'}, 
      body: JSON.stringify(payload) 
    });
  } else {
    res = await fetchJson(API_CANCHAS, { 
      method: 'POST', 
      headers: {'Content-Type':'application/json'}, 
      body: JSON.stringify(payload) 
    });
  }
  
  if(res && !res.error){
    loadCanchas();
    resetForm();
    alert(editingId ? 'Cancha actualizada correctamente' : 'Cancha creada correctamente');
  } else {
    alert(res && res.error ? res.error : 'Error guardando cancha');
  }
});

document.getElementById('btn-reset').addEventListener('click', resetForm);

function resetForm(){
  document.getElementById('editingId').value = '';
  document.getElementById('nombre').value = '';
  document.getElementById('id_deporte').value = '';
  document.getElementById('superficie').value = '';
  document.getElementById('precio_hora').value = '';
  document.getElementById('iluminacion').checked = false;
  document.getElementById('activa').checked = true;
  document.getElementById('btn-submit').textContent = 'Guardar';
  const mainTitle = document.getElementById('main-title');
  if(mainTitle) mainTitle.textContent = 'Registrar nueva cancha';
}

// Inicializar
document.addEventListener('DOMContentLoaded', init);
