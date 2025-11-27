// API endpoints
const API_RESERVAS = '/api/reservas';
const API_CLIENTES = '/api/clientes';

let todasLasReservas = [];
let todosLosClientes = [];

// Función para cargar datos iniciales
async function cargarDatos() {
  try {
    const [resReservas, resClientes] = await Promise.all([
      fetch(API_RESERVAS),
      fetch(API_CLIENTES)
    ]);
    
    todasLasReservas = await resReservas.json();
    todosLosClientes = await resClientes.json();
    
    console.log(`Cargadas ${todasLasReservas.length} reservas y ${todosLosClientes.length} clientes`);
  } catch (error) {
    console.error('Error al cargar datos:', error);
    mostrarError('Error al cargar los datos. Por favor, recargue la página.');
  }
}

// Función para buscar reservas con filtros
function buscarReservas() {
  const filtroFecha = document.getElementById('filtro-fecha').value;
  const filtroCliente = document.getElementById('filtro-cliente').value.toLowerCase().trim();
  const filtroEstado = document.getElementById('filtro-estado').value;
  
  // Si no hay filtros, mostrar mensaje
  if (!filtroFecha && !filtroCliente && !filtroEstado) {
    document.getElementById('mensaje-busqueda').style.display = 'block';
    document.getElementById('resultados-container').innerHTML = '';
    return;
  }
  
  document.getElementById('mensaje-busqueda').style.display = 'none';
  document.getElementById('loading').style.display = 'block';
  
  // Simular delay para mostrar loading (opcional)
  setTimeout(() => {
    let reservasFiltradas = [...todasLasReservas];
    
    // Filtrar por fecha
    if (filtroFecha) {
      reservasFiltradas = reservasFiltradas.filter(r => r.fecha_reserva === filtroFecha);
    }
    
    // Filtrar por cliente
    if (filtroCliente) {
      reservasFiltradas = reservasFiltradas.filter(r => {
        const cliente = todosLosClientes.find(c => c.id_cliente === r.id_cliente);
        if (!cliente) return false;
        const nombreCompleto = `${cliente.nombre} ${cliente.apellido}`.toLowerCase();
        return nombreCompleto.includes(filtroCliente);
      });
    }
    
    // Filtrar por estado
    if (filtroEstado) {
      reservasFiltradas = reservasFiltradas.filter(r => {
        return obtenerEstadoReal(r) === filtroEstado;
      });
    }
    
    document.getElementById('loading').style.display = 'none';
    mostrarResultados(reservasFiltradas);
  }, 300);
}

// Función para mostrar resultados
function mostrarResultados(reservas) {
  const container = document.getElementById('resultados-container');
  
  if (reservas.length === 0) {
    container.innerHTML = `
      <div class="alert alert-warning">
        <i class="bi bi-exclamation-triangle"></i> No se encontraron reservas con los filtros seleccionados.
      </div>
    `;
    return;
  }
  
  // Ordenar por fecha y hora
  reservas.sort((a, b) => {
    const fechaA = new Date(a.fecha_reserva + ' ' + a.hora_inicio);
    const fechaB = new Date(b.fecha_reserva + ' ' + b.hora_inicio);
    return fechaB - fechaA; // Más recientes primero
  });
  
  let html = `
    <div class="alert alert-success mb-3">
      <i class="bi bi-check-circle"></i> Se encontraron <strong>${reservas.length}</strong> reserva(s).
    </div>
    <div class="table-responsive">
      <table class="table table-hover">
        <thead>
          <tr>
            <th>ID</th>
            <th>Cliente</th>
            <th>Deporte</th>
            <th>Fecha</th>
            <th>Horario</th>
            <th>Estado</th>
            <th>Total</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
  `;
  
  reservas.forEach(r => {
    const cliente = todosLosClientes.find(c => c.id_cliente === r.id_cliente);
    const nombreCliente = cliente ? `${cliente.nombre} ${cliente.apellido}` : 'Desconocido';
    const dniCliente = cliente ? `DNI: ${cliente.dni}` : '';
    
    // Formatear fecha
    const [year, month, day] = r.fecha_reserva.split('-');
    const fechaFormateada = `${day}/${month}/${year}`;
    
    // Obtener estado real y estilo
    const estadoReal = obtenerEstadoReal(r);
    const { estadoClass, estadoIcon } = obtenerEstiloEstado(estadoReal);
    
    html += `
      <tr>
        <td><strong>#${r.id_reserva}</strong></td>
        <td>
          <strong>${nombreCliente}</strong><br>
          <small class="text-muted">${dniCliente}</small>
        </td>
        <td><i class="bi bi-trophy"></i> ${r.deporte || 'N/A'}</td>
        <td>${fechaFormateada}</td>
        <td><strong>${r.hora_inicio} - ${r.hora_fin}</strong></td>
        <td><span class="badge ${estadoClass}">${estadoIcon} ${estadoReal}</span></td>
        <td><strong>$${parseFloat(r.precio_total).toLocaleString('es-AR', {minimumFractionDigits: 2})}</strong></td>
        <td>
          <button class="btn btn-sm btn-outline-primary" onclick="verDetalleReserva(${r.id_reserva})">
            <i class="bi bi-eye"></i> Ver detalle
          </button>
        </td>
      </tr>
    `;
  });
  
  html += `
        </tbody>
      </table>
    </div>
  `;
  
  container.innerHTML = html;
}

// Función para ver detalle de una reserva (debe estar en scope global)
window.verDetalleReserva = async function(idReserva) {
  try {
    const res = await fetch(`${API_RESERVAS}/${idReserva}`);
    if (!res.ok) {
      throw new Error(`Error HTTP: ${res.status}`);
    }
    const reserva = await res.json();
    const cliente = todosLosClientes.find(c => c.id_cliente === reserva.id_cliente);
    
    const [year, month, day] = reserva.fecha_reserva.split('-');
    const fechaFormateada = `${day}/${month}/${year}`;
    
    let serviciosHtml = '<p class="text-muted mb-0">Sin servicios adicionales</p>';
    if (reserva.servicios_adicionales && reserva.servicios_adicionales.length > 0) {
      serviciosHtml = '<div class="table-responsive"><table class="table table-sm table-borderless mb-0">';
      reserva.servicios_adicionales.forEach(s => {
        const precioTotal = (parseFloat(s.precio_adicional) * s.cantidad).toFixed(2);
        serviciosHtml += `
          <tr>
            <td><i class="bi bi-plus-circle text-primary"></i> ${s.nombre}</td>
            <td class="text-center">x${s.cantidad}</td>
            <td class="text-end"><strong>$${precioTotal}</strong></td>
          </tr>
        `;
      });
      serviciosHtml += '</table></div>';
    }
    
    const modalHtml = `
      <div class="modal fade" id="modalDetalle" tabindex="-1">
        <div class="modal-dialog modal-lg">
          <div class="modal-content">
            <div class="modal-header bg-primary text-white">
              <h5 class="modal-title"><i class="bi bi-info-circle"></i> Detalle de Reserva #${reserva.id_reserva}</h5>
              <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
            </div>
            <div class="modal-body">
              <div class="row">
                <div class="col-md-6">
                  <h6 class="text-muted mb-2"><i class="bi bi-person-circle"></i> INFORMACIÓN DEL CLIENTE</h6>
                  <div class="card bg-light mb-3">
                    <div class="card-body p-3">
                      <p class="mb-1"><strong>${cliente ? cliente.nombre + ' ' + cliente.apellido : 'Desconocido'}</strong></p>
                      <p class="mb-1"><small><i class="bi bi-credit-card"></i> DNI: ${cliente ? cliente.dni : 'N/A'}</small></p>
                      <p class="mb-1"><small><i class="bi bi-envelope"></i> ${cliente ? cliente.email : 'N/A'}</small></p>
                      <p class="mb-0"><small><i class="bi bi-telephone"></i> ${cliente ? cliente.telefono : 'N/A'}</small></p>
                    </div>
                  </div>
                </div>
                <div class="col-md-6">
                  <h6 class="text-muted mb-2"><i class="bi bi-geo-alt"></i> INFORMACIÓN DE LA CANCHA</h6>
                  <div class="card bg-light mb-3">
                    <div class="card-body p-3">
                      <p class="mb-1"><strong>${reserva.nombre_cancha || 'N/A'}</strong></p>
                      <p class="mb-0"><small><i class="bi bi-trophy"></i> Deporte: ${reserva.deporte || 'N/A'}</small></p>
                    </div>
                  </div>
                </div>
              </div>
              
              <hr>
              
              <div class="row">
                <div class="col-md-6">
                  <h6 class="text-muted mb-2"><i class="bi bi-calendar-event"></i> FECHA Y HORARIO</h6>
                  <div class="card bg-light mb-3">
                    <div class="card-body p-3">
                      <p class="mb-1"><i class="bi bi-calendar3"></i> <strong>${fechaFormateada}</strong></p>
                      <p class="mb-0"><i class="bi bi-clock"></i> <strong class="text-primary">${reserva.hora_inicio} - ${reserva.hora_fin}</strong></p>
                    </div>
                  </div>
                </div>
                <div class="col-md-6">
                  <h6 class="text-muted mb-2"><i class="bi bi-info-circle"></i> ESTADO</h6>
                  <div class="card bg-light mb-3">
                    <div class="card-body p-3">
                      <span class="badge ${reserva.estado === 'Pagado' ? 'bg-success' : reserva.estado === 'Cancelado' ? 'bg-danger' : 'bg-warning text-dark'} fs-6">
                        ${reserva.estado || 'Pendiente'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              
              <hr>
              
              <h6 class="text-muted mb-2"><i class="bi bi-plus-square"></i> SERVICIOS ADICIONALES</h6>
              <div class="card bg-light mb-3">
                <div class="card-body p-3">
                  ${serviciosHtml}
                </div>
              </div>
              
              <div class="alert alert-success mb-0">
                <div class="d-flex justify-content-between align-items-center">
                  <strong class="fs-5"><i class="bi bi-cash-stack"></i> Total a pagar:</strong>
                  <span class="fs-3 fw-bold text-success">$${parseFloat(reserva.precio_total).toLocaleString('es-AR', {minimumFractionDigits: 2})}</span>
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cerrar</button>
            </div>
          </div>
        </div>
      </div>
    `;
    
    // Eliminar modal previo si existe
    const prevModal = document.getElementById('modalDetalle');
    if (prevModal) prevModal.remove();
    
    // Agregar modal al body
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
    // Mostrar modal
    const modal = new bootstrap.Modal(document.getElementById('modalDetalle'));
    modal.show();
    
    // Limpiar modal al cerrar
    document.getElementById('modalDetalle').addEventListener('hidden.bs.modal', function() {
      this.remove();
    });
    
  } catch (error) {
    console.error('Error al cargar detalle:', error);
    alert('Error al cargar el detalle de la reserva: ' + error.message);
  }
}

// Función para mostrar error
function mostrarError(mensaje) {
  const container = document.getElementById('resultados-container');
  container.innerHTML = `
    <div class="alert alert-danger">
      <i class="bi bi-exclamation-triangle"></i> ${mensaje}
    </div>
  `;
}

// Función para limpiar filtros
function limpiarFiltros() {
  document.getElementById('filtro-fecha').value = '';
  document.getElementById('filtro-cliente').value = '';
  document.getElementById('filtro-estado').value = '';
  document.getElementById('resultados-container').innerHTML = '';
  document.getElementById('mensaje-busqueda').style.display = 'block';
}

// Función auxiliar para obtener el estado real de una reserva
function obtenerEstadoReal(reserva) {
  let estado = reserva.estado || 'Pendiente';
  
  // Verificar si la reserva ya pasó
  const fechaHoraFin = new Date(reserva.fecha_reserva + ' ' + reserva.hora_fin);
  const ahora = new Date();
  
  if (fechaHoraFin < ahora && estado !== 'Cancelado') {
    return 'Finalizada';
  }
  
  return estado;
}

// Función auxiliar para obtener clase e icono de estado
function obtenerEstiloEstado(estado) {
  let estadoClass = '';
  let estadoIcon = '';
  
  if (estado === 'Finalizada') {
    estadoClass = 'bg-secondary text-white';
    estadoIcon = '<i class="bi bi-check-all"></i>';
  } else if (estado === 'Pagado') {
    estadoClass = 'bg-success text-white';
    estadoIcon = '<i class="bi bi-check-circle-fill"></i>';
  } else if (estado === 'Cancelado') {
    estadoClass = 'bg-danger text-white';
    estadoIcon = '<i class="bi bi-x-circle-fill"></i>';
  } else {
    estadoClass = 'bg-warning text-dark';
    estadoIcon = '<i class="bi bi-clock-fill"></i>';
  }
  
  return { estadoClass, estadoIcon };
}

// Event listeners
document.addEventListener('DOMContentLoaded', async function() {
  await cargarDatos();
  
  document.getElementById('mensaje-busqueda').style.display = 'block';
  
  // Cargar próximas reservas (10 días)
  mostrarProximasReservas();
  
  document.getElementById('btn-buscar').addEventListener('click', buscarReservas);
  document.getElementById('btn-limpiar').addEventListener('click', limpiarFiltros);
  
  // Buscar al presionar Enter en los inputs
  document.getElementById('filtro-fecha').addEventListener('change', buscarReservas);
  document.getElementById('filtro-cliente').addEventListener('keypress', function(e) {
    if (e.key === 'Enter') buscarReservas();
  });
  document.getElementById('filtro-estado').addEventListener('change', buscarReservas);
});

// Función para mostrar próximas reservas (10 días)
function mostrarProximasReservas() {
  const container = document.getElementById('proximas-reservas-container');
  const loading = document.getElementById('loading-proximas');
  
  loading.style.display = 'block';
  
  setTimeout(() => {
    const hoy = new Date();
    const fechaLimite = new Date();
    fechaLimite.setDate(hoy.getDate() + 10);
    
    // Convertir fechas a formato YYYY-MM-DD para comparación
    const fechaHoyStr = hoy.toISOString().split('T')[0];
    const fechaLimiteStr = fechaLimite.toISOString().split('T')[0];
    
    // Filtrar reservas de los próximos 10 días
    const proximasReservas = todasLasReservas.filter(r => {
      return r.fecha_reserva >= fechaHoyStr && r.fecha_reserva <= fechaLimiteStr;
    });
    
    loading.style.display = 'none';
    
    if (proximasReservas.length === 0) {
      container.innerHTML = `
        <div class="alert alert-info">
          <i class="bi bi-info-circle"></i> No hay reservas programadas para los próximos 10 días.
        </div>
      `;
      return;
    }
    
    // Ordenar por fecha y hora (más próximas primero)
    proximasReservas.sort((a, b) => {
      const fechaA = new Date(a.fecha_reserva + ' ' + a.hora_inicio);
      const fechaB = new Date(b.fecha_reserva + ' ' + b.hora_inicio);
      return fechaA - fechaB;
    });
    
    let html = `
      <div class="alert alert-success mb-3">
        <i class="bi bi-calendar-check"></i> Se encontraron <strong>${proximasReservas.length}</strong> reserva(s) en los próximos 10 días.
      </div>
      <div class="table-responsive">
        <table class="table table-hover">
          <thead>
            <tr>
              <th>ID</th>
              <th>Cliente</th>
              <th>Deporte</th>
              <th>Fecha</th>
              <th>Horario</th>
              <th>Estado</th>
              <th>Total</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
    `;
    
    proximasReservas.forEach(r => {
      const cliente = todosLosClientes.find(c => c.id_cliente === r.id_cliente);
      const nombreCliente = cliente ? `${cliente.nombre} ${cliente.apellido}` : 'Desconocido';
      const dniCliente = cliente ? `DNI: ${cliente.dni}` : '';
      
      // Formatear fecha
      const [year, month, day] = r.fecha_reserva.split('-');
      const fechaFormateada = `${day}/${month}/${year}`;
      
      // Calcular días restantes
      const fechaReserva = new Date(r.fecha_reserva);
      const diasRestantes = Math.ceil((fechaReserva - hoy) / (1000 * 60 * 60 * 24));
      const diasTexto = diasRestantes === 0 ? 'Hoy' : diasRestantes === 1 ? 'Mañana' : `En ${diasRestantes} días`;
      
      // Obtener estado real y estilo
      const estadoReal = obtenerEstadoReal(r);
      const { estadoClass, estadoIcon } = obtenerEstiloEstado(estadoReal);
      
      html += `
        <tr>
          <td><strong>#${r.id_reserva}</strong></td>
          <td>
            <strong>${nombreCliente}</strong><br>
            <small class="text-muted">${dniCliente}</small>
          </td>
          <td>${r.nombre_cancha || 'N/A'}</td>
          <td>
            ${fechaFormateada}<br>
            <small class="text-primary"><strong>${diasTexto}</strong></small>
          </td>
          <td><strong>${r.hora_inicio} - ${r.hora_fin}</strong></td>
          <td><span class="badge ${estadoClass}">${estadoIcon} ${estadoReal}</span></td>
          <td><strong>$${parseFloat(r.precio_total).toLocaleString('es-AR', {minimumFractionDigits: 2})}</strong></td>
          <td>
            <button class="btn btn-sm btn-outline-primary" onclick="verDetalleReserva(${r.id_reserva})">
              <i class="bi bi-eye"></i> Ver detalle
            </button>
          </td>
        </tr>
      `;
    });
    
    html += `
          </tbody>
        </table>
      </div>
    `;
    
    container.innerHTML = html;
  }, 300);
}
