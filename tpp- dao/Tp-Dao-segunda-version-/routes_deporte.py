from flask import Blueprint, request, jsonify
from app import db
from models import Deporte, ServicioAdicional

bp = Blueprint('deportes', __name__)


def _parse_price(value):
    """Intentar parsear un precio tolerante a formatos (coma como separador, strings vacíos)."""
    if value is None:
        return 0.0
    if isinstance(value, (int, float)):
        return float(value)
    s = str(value).strip()
    if not s:
        return 0.0
    # aceptar coma como separador decimal
    s = s.replace(',', '.')
    try:
        return float(s)
    except Exception:
        return 0.0


def deporte_to_dict(d: Deporte):
    return {
        'id_deporte': d.id_deporte,
        'nombre': d.nombre,
        'duracion_minutos': d.duracion_minutos,
        # 'necesita_arbitros' removed from API (árbitros son ahora servicios)
        'servicios': [
            {'id_servicio': s.id_servicio, 'nombre': s.nombre, 'precio_adicional': str(s.precio_adicional), 'activo': bool(s.activo)}
            for s in getattr(d, 'servicios_adicionales', [])
        ]
    }


@bp.route('/', methods=['GET'])
def list_deportes():
    deps = Deporte.query.order_by(Deporte.nombre).all()
    return jsonify([deporte_to_dict(d) for d in deps])


@bp.route('/<int:id_deporte>', methods=['GET'])
def get_deporte(id_deporte):
    d = Deporte.query.get_or_404(id_deporte)
    return jsonify(deporte_to_dict(d))


@bp.route('/', methods=['POST'])
def create_deporte():
    data = request.get_json() or {}
    nombre = (data.get('nombre') or '').strip()
    if not nombre:
        return jsonify({'error': 'El nombre es obligatorio'}), 400
    
    dur = data.get('duracion_minutos')
    if dur is None or int(dur) <= 0:
        return jsonify({'error': 'La duración debe ser mayor a 0 minutos'}), 400
    
    dur = int(dur)
    d = Deporte(nombre=nombre, duracion_minutos=dur)
    db.session.add(d)
    db.session.commit()
    # si se enviaron servicios en el payload, créelos asociados al deporte
    servicios = data.get('servicios') or []
    created = []
    for s in servicios:
        nombre_s = (s.get('nombre') or '').strip()
        precio = _parse_price(s.get('precio_adicional'))
        if precio < 0:
            return jsonify({'error': 'El precio de los servicios no puede ser negativo'}), 400
        if not nombre_s:
            continue
        svc = ServicioAdicional(nombre=nombre_s, precio_adicional=precio, id_deporte=d.id_deporte, activo=True)
        db.session.add(svc)
        created.append(svc)
    if created:
        db.session.commit()
    return jsonify(deporte_to_dict(d)), 201


@bp.route('/<int:id_deporte>', methods=['PUT'])
def update_deporte(id_deporte):
    d = Deporte.query.get_or_404(id_deporte)
    data = request.get_json() or {}
    
    if 'nombre' in data:
        nombre = (data.get('nombre') or '').strip()
        if not nombre:
            return jsonify({'error': 'El nombre es obligatorio'}), 400
        d.nombre = nombre
    
    if 'duracion_minutos' in data:
        dur = data.get('duracion_minutos')
        if dur is None or int(dur) <= 0:
            return jsonify({'error': 'La duración debe ser mayor a 0 minutos'}), 400
        d.duracion_minutos = int(dur)
    
    # Manejar servicios: actualizar existentes o crear nuevos
    servicios = data.get('servicios') or []
    for s in servicios:
        nombre_s = (s.get('nombre') or '').strip()
        precio = _parse_price(s.get('precio_adicional'))
        if precio < 0:
            return jsonify({'error': 'El precio de los servicios no puede ser negativo'}), 400
        if not nombre_s:
            continue
        
        # Si tiene id_servicio, actualizar el existente
        id_servicio = s.get('id_servicio')
        if id_servicio:
            svc_existente = ServicioAdicional.query.get(int(id_servicio))
            if svc_existente and svc_existente.id_deporte == id_deporte:
                svc_existente.nombre = nombre_s
                svc_existente.precio_adicional = precio
        else:
            # Si no tiene ID, crear uno nuevo
            svc_nuevo = ServicioAdicional(nombre=nombre_s, precio_adicional=precio, id_deporte=d.id_deporte, activo=True)
            db.session.add(svc_nuevo)
    
    db.session.commit()
    return jsonify(deporte_to_dict(d))


@bp.route('/<int:id_deporte>', methods=['DELETE'])
def delete_deporte(id_deporte):
    d = Deporte.query.get_or_404(id_deporte)
    try:
        db.session.delete(d)
        db.session.commit()
        return jsonify({'message': 'Deporte eliminado'})
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': 'No se pudo eliminar deporte', 'details': str(e)}), 500


# Endpoints para servicios por deporte (listado y creación individual)
@bp.route('/<int:id_deporte>/servicios', methods=['GET'])
def list_servicios(id_deporte):
    """Devuelve servicios GLOBALES (id_deporte=NULL) + servicios específicos del deporte"""
    d = Deporte.query.get_or_404(id_deporte)
    
    # Servicios globales (iluminación, etc.) - disponibles para todas las canchas
    servicios_globales = ServicioAdicional.query.filter_by(id_deporte=None, activo=True).all()
    
    # Servicios específicos del deporte (paletas, raquetas, etc.)
    servicios_deporte = getattr(d, 'servicios_adicionales', [])
    
    out = []
    
    # Agregar servicios globales primero
    for s in servicios_globales:
        out.append({
            'id_servicio': s.id_servicio,
            'nombre': s.nombre,
            'precio_adicional': str(s.precio_adicional),
            'activo': bool(s.activo),
            'es_global': True
        })
    
    # Agregar servicios específicos del deporte
    for s in servicios_deporte:
        if s.activo:  # Solo servicios activos
            out.append({
                'id_servicio': s.id_servicio,
                'nombre': s.nombre,
                'precio_adicional': str(s.precio_adicional),
                'activo': bool(s.activo),
                'es_global': False
            })
    
    return jsonify(out)


@bp.route('/<int:id_deporte>/servicios', methods=['POST'])
def add_servicio(id_deporte):
    d = Deporte.query.get_or_404(id_deporte)
    data = request.get_json() or {}
    nombre = (data.get('nombre') or '').strip()
    if not nombre:
        return jsonify({'error': 'nombre es obligatorio'}), 400
    precio = _parse_price(data.get('precio_adicional'))
    svc = ServicioAdicional(nombre=nombre, precio_adicional=precio, id_deporte=id_deporte, activo=bool(data.get('activo', True)))
    db.session.add(svc)
    db.session.commit()
    return jsonify({'id_servicio': svc.id_servicio, 'nombre': svc.nombre, 'precio_adicional': str(svc.precio_adicional), 'activo': bool(svc.activo)}), 201


@bp.route('/<int:id_deporte>/servicios/<int:id_servicio>', methods=['DELETE'])
def delete_servicio(id_deporte, id_servicio):
    """Eliminar un servicio específico de un deporte"""
    servicio = ServicioAdicional.query.get_or_404(id_servicio)
    
    # Verificar que el servicio pertenece al deporte
    if servicio.id_deporte != id_deporte:
        return jsonify({'error': 'El servicio no pertenece a este deporte'}), 400
    
    try:
        db.session.delete(servicio)
        db.session.commit()
        return jsonify({'message': 'Servicio eliminado correctamente'})
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': 'No se pudo eliminar el servicio', 'details': str(e)}), 500
