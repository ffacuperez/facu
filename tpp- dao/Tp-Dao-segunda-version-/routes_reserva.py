from flask import Blueprint, request, jsonify
from app import db
from models import (
    Reserva,
    Cliente,
    Cancha,
    HorarioDisponible,
    EstadoReserva,
    ServicioAdicional,
    ReservaServicio,
    Partido,
    Pago,
    MetodoPago,
    Deporte,
)
from datetime import datetime, date as _date, timedelta
from decimal import Decimal

bp = Blueprint('reservas', __name__)


def time_from_str(s: str):
    return datetime.strptime(s, '%H:%M').time()


def date_from_str(s: str):
    return datetime.strptime(s, '%Y-%m-%d').date()


@bp.route('/', methods=['POST'])
def create_reserva():
    data = request.get_json() or {}
    try:
        id_cliente = int(data.get('id_cliente'))
        id_cancha = int(data.get('id_cancha'))
        fecha_reserva = date_from_str(data.get('fecha_reserva'))
        hora_inicio = time_from_str(data.get('hora_inicio'))
        hora_fin = time_from_str(data.get('hora_fin'))
    except Exception:
        return jsonify({'error': 'Campos inválidos o formato incorrecto. fecha: YYYY-MM-DD, horas: HH:MM'}), 400

    # Validar que la fecha no sea en el pasado y esté dentro del rango permitido (hoy a hoy+30 días)
    hoy = _date.today()
    fecha_maxima = hoy + timedelta(days=30)
    
    if fecha_reserva < hoy:
        return jsonify({'error': f'FECHA_INVALIDA: La fecha seleccionada ({fecha_reserva}) ya ha pasado. Seleccione una fecha a partir de hoy ({hoy}) hasta {fecha_maxima}'}), 400
    
    if fecha_reserva > fecha_maxima:
        return jsonify({'error': f'FECHA_INVALIDA: La fecha seleccionada ({fecha_reserva}) excede el límite de 1 mes. Seleccione una fecha a partir de hoy ({hoy}) hasta {fecha_maxima}'}), 400

    # Permitimos reservas desde las 08:00 hasta las 23:00 del mismo día
    # Además la duración requerida depende del deporte de la cancha.
    # Permitimos slots cada 30 minutos (00 o 30). No forzamos minutos == 00.
    if hora_inicio.minute not in (0, 30) or hora_fin.minute not in (0, 30):
        return jsonify({'error': 'Las horas deben tener minutos 00 o 30 (ej. 08:00, 08:30).'}), 400

    dt_start = datetime.combine(fecha_reserva, hora_inicio)
    dt_end = datetime.combine(fecha_reserva, hora_fin)
    # si hora_fin es menor o igual a hora_inicio, asumir que terminó al día siguiente
    if dt_end <= dt_start:
        dt_end = dt_end + timedelta(days=1)

    # Rango global permitido: [fecha_reserva 08:00, fecha_reserva 23:59]
    window_start = datetime.combine(fecha_reserva, datetime.strptime('08:00', '%H:%M').time())
    window_end = datetime.combine(fecha_reserva, datetime.strptime('23:59', '%H:%M').time())
    if dt_start < window_start or dt_start.time() > datetime.strptime('23:00', '%H:%M').time():
        return jsonify({'error': 'Horario fuera de rango. Las reservas sólo pueden realizarse entre 08:00 y 23:00.'}), 400

    # Verificar que la hora de fin no exceda las 24:00 del mismo día
    if dt_end.date() > fecha_reserva or dt_end.time() > datetime.strptime('23:59', '%H:%M').time():
        return jsonify({'error': 'La reserva debe finalizar antes de las 24:00 del mismo día.'}), 400

    # Verificar existencia de cliente y cancha
    cliente = Cliente.query.get(id_cliente)
    if not cliente or not cliente.activo:
        return jsonify({'error': 'Cliente no existe o no está activo'}), 400

    cancha = Cancha.query.get(id_cancha)
    if not cancha or not cancha.activa:
        return jsonify({'error': 'Cancha no existe o no está activa'}), 400

    # Duración fija de 60 minutos para todas las canchas
    duracion_minutos = 60

    # Validar que la duración solicitada coincida con la duración esperada para el deporte
    expected_end = dt_start + timedelta(minutes=duracion_minutos)
    if expected_end != dt_end:
        return jsonify({'error': f'La reserva para {cancha.tipo_deporte or "este deporte"} debe durar {duracion_minutos} minutos. Hora esperada de fin: {expected_end.time().strftime("%H:%M")}' }), 400

    # Validar que exista un estado por defecto (Pendiente) para asignar
    estado_default = EstadoReserva.query.filter_by(nombre='Pendiente').first() or EstadoReserva.query.first()
    if not estado_default:
        return jsonify({'error': 'No hay estados de reserva definidos. Cree al menos uno (ej: Pendiente)'}), 400

    # Si hay horarios definidos para la cancha, validar que el horario solicitado esté contenido
    horarios = HorarioDisponible.query.filter_by(id_cancha=id_cancha).all()
    if horarios:
        # Determinar nombre del día en español para comparar con dia_semana si así se usa
        weekday_es = ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'][fecha_reserva.weekday()]
        ok = False
        for h in horarios:
            if h.dia_semana and h.dia_semana.lower() != weekday_es.lower():
                continue
            # si el horario cubre el intervalo solicitado
            if (h.hora_inicio <= hora_inicio) and (h.hora_fin >= hora_fin) and h.disponible:
                ok = True
                break
        if not ok:
            return jsonify({'error': 'HORARIO_DISPONIBLE: La cancha no tiene un horario disponible que cubra el intervalo solicitado'}), 409

    # Verificar solapamientos con otras reservas en la misma cancha y fecha
    # Verificar solapamientos con otras reservas: para soportar cruces de medianoche normalizamos intervalos
    candidate_dates = [fecha_reserva, fecha_reserva - timedelta(days=1)]
    existing_reservas = Reserva.query.filter(
        Reserva.id_cancha == id_cancha,
        Reserva.fecha_reserva.in_(candidate_dates)
    ).all()

    def to_datetime_interval(res):
        s = datetime.combine(res.fecha_reserva, res.hora_inicio)
        e = datetime.combine(res.fecha_reserva, res.hora_fin)
        if e <= s:
            e = e + timedelta(days=1)
        return s, e

    for ex in existing_reservas:
        s_ex, e_ex = to_datetime_interval(ex)
        if dt_start < e_ex and s_ex < dt_end:
            return jsonify({'error': 'RESERVAS: Ya existe una reserva en ese horario para la cancha seleccionada'}), 409

    # Verificar solapamientos con PARTIDOS en la misma cancha y fecha
    # Verificar solapamientos con PARTIDOS (incluir partido del día anterior que cruza medianoche)
    existing_partidos = Partido.query.filter(
        Partido.id_cancha == id_cancha,
        Partido.fecha_partido.in_(candidate_dates)
    ).all()
    def to_datetime_interval_part(p):
        s = datetime.combine(p.fecha_partido, p.hora_inicio)
        e = datetime.combine(p.fecha_partido, p.hora_fin)
        if e <= s:
            e = e + timedelta(days=1)
        return s, e

    for p in existing_partidos:
        s_p, e_p = to_datetime_interval_part(p)
        if dt_start < e_p and s_p < dt_end:
            return jsonify({'error': 'PARTIDOS: Ya existe un partido en ese horario para la cancha seleccionada'}), 409

    # Calcular precio: precio_hora * duración + servicios
    # duración en horas (decimal)
    duration_hours = Decimal((dt_end - dt_start).total_seconds() / 3600)
    precio_base = Decimal(cancha.precio_hora or Decimal('0'))
    
    # Aplicar incremento del 15% para sábados (5) y domingos (6)
    dia_semana = fecha_reserva.weekday()
    if dia_semana == 5 or dia_semana == 6:  # Sábado=5, Domingo=6
        precio_base = precio_base * Decimal('1.15')
    
    total = (precio_base * duration_hours)

    # Procesar servicios adicionales antes de validar iluminación
    servicios = data.get('servicios_adicionales') or []
    tiene_iluminacion = False
    
    # Verificar si hay servicio de iluminación en la lista
    for s in servicios:
        sid = s.get('id_servicio') if isinstance(s, dict) else s
        svc = ServicioAdicional.query.get(sid)
        if svc and 'iluminación' in svc.nombre.lower():
            tiene_iluminacion = True
            break
    
    # Si la reserva comienza a las 18:00 o después, iluminación es OBLIGATORIA
    # Agregar servicio de iluminación automáticamente si no está
    if hora_inicio >= datetime.strptime('18:00', '%H:%M').time() and not tiene_iluminacion:
        # Buscar el servicio de iluminación en la BD
        servicio_ilum = ServicioAdicional.query.filter(
            ServicioAdicional.nombre.ilike('%iluminación%'),
            ServicioAdicional.activo == True
        ).first()
        
        if servicio_ilum:
            # Agregarlo automáticamente a la lista de servicios
            servicios.append({'id_servicio': servicio_ilum.id_servicio, 'cantidad': 1})
            tiene_iluminacion = True

    # Crear la reserva con estado por defecto
    reserva = Reserva(
        id_cliente=id_cliente,
        id_cancha=id_cancha,
        id_estado=estado_default.id_estado,
        fecha_reserva=fecha_reserva,
        hora_inicio=hora_inicio,
        hora_fin=hora_fin,
        precio_total=total.quantize(Decimal('0.01')),
        usa_iluminacion=tiene_iluminacion,
    )
    db.session.add(reserva)
    db.session.flush()  # obtener id_reserva sin commit todavía

    # Procesar servicios adicionales (lista de objetos con id_servicio y cantidad opcional)
    for s in servicios:
        sid = s.get('id_servicio') if isinstance(s, dict) else s
        cantidad = int(s.get('cantidad', 1)) if isinstance(s, dict) else 1
        svc = ServicioAdicional.query.get(sid)
        if not svc or not svc.activo:
            db.session.rollback()
            return jsonify({'error': f'Servicio adicional inválido: {sid}'}), 400
        rs = ReservaServicio(id_reserva=reserva.id_reserva, id_servicio=svc.id_servicio, cantidad=cantidad)
        db.session.add(rs)
        # sumar precio
        total += (Decimal(svc.precio_adicional or Decimal('0')) * Decimal(cantidad))

    reserva.precio_total = total.quantize(Decimal('0.01'))

    # Commit final
    db.session.commit()

    return jsonify({'id_reserva': reserva.id_reserva, 'precio_total': str(reserva.precio_total)}), 201


@bp.route('/', methods=['GET'])
def list_reservas():
    """Listar reservas. Query params opcionales: id_cancha, fecha_reserva=YYYY-MM-DD"""
    try:
        id_cancha = request.args.get('id_cancha')
        fecha_str = request.args.get('fecha_reserva')
        q = Reserva.query
        if id_cancha:
            q = q.filter(Reserva.id_cancha == int(id_cancha))
        if fecha_str:
            fecha = date_from_str(fecha_str)
            q = q.filter(Reserva.fecha_reserva == fecha)
    except Exception:
        return jsonify({'error': 'Parámetros inválidos'}), 400

    reservas = q.all()
    out = []
    for r in reservas:
        # incluir información de pago si existe (último pago registrado)
        # obtener último pago registrado para esta reserva (si existe)
        last_pago = None
        pagos_res = Pago.query.filter_by(id_reserva=r.id_reserva).order_by(Pago.fecha_pago).all()
        if pagos_res and len(pagos_res) > 0:
            p = pagos_res[-1]
            metodo = MetodoPago.query.get(p.id_metodo)
            last_pago = {'id_pago': p.id_pago, 'id_metodo': p.id_metodo, 'metodo_nombre': metodo.nombre if metodo else None, 'monto': str(p.monto)}

        out.append({
            'id_reserva': r.id_reserva,
            'id_cliente': r.id_cliente,
            'cliente_nombre': getattr(r.cliente, 'nombre', None),
            'cliente_apellido': getattr(r.cliente, 'apellido', None),
            'id_cancha': r.id_cancha,
            'fecha_reserva': r.fecha_reserva.isoformat(),
            'hora_inicio': r.hora_inicio.strftime('%H:%M'),
            'hora_fin': r.hora_fin.strftime('%H:%M'),
            'precio_total': str(r.precio_total),
            'usa_iluminacion': bool(r.usa_iluminacion),
            'pago': last_pago,
        })
    return jsonify(out)


@bp.route('/<int:id_reserva>', methods=['PUT'])
def update_reserva(id_reserva):
    """Actualiza una reserva existente (fecha, hora, cancha, servicios)."""
    r = Reserva.query.get(id_reserva)
    if not r:
        return jsonify({'error': 'Reserva no encontrada'}), 404

    data = request.get_json() or {}
    
    # Campos opcionales para actualizar
    nueva_fecha = data.get('fecha_reserva')
    nueva_hora_inicio = data.get('hora_inicio')
    nueva_hora_fin = data.get('hora_fin')
    nuevo_id_cancha = data.get('id_cancha')
    nueva_iluminacion = data.get('usa_iluminacion')
    nuevos_servicios = data.get('servicios_adicionales')  # [{id_servicio, cantidad}]

    # Variables para validación
    fecha_reserva = r.fecha_reserva
    hora_inicio = r.hora_inicio
    hora_fin = r.hora_fin
    id_cancha = r.id_cancha

    # Actualizar solo si se proporcionan nuevos valores
    try:
        if nueva_fecha:
            fecha_reserva = date_from_str(nueva_fecha)
        if nueva_hora_inicio:
            hora_inicio = time_from_str(nueva_hora_inicio)
        if nueva_hora_fin:
            hora_fin = time_from_str(nueva_hora_fin)
        if nuevo_id_cancha:
            id_cancha = int(nuevo_id_cancha)
    except Exception:
        return jsonify({'error': 'Formato inválido. fecha: YYYY-MM-DD, horas: HH:MM'}), 400

    # Validar horarios (misma lógica que en create_reserva)
    if hora_inicio.minute not in (0, 30) or hora_fin.minute not in (0, 30):
        return jsonify({'error': 'Las horas deben tener minutos 00 o 30'}), 400

    dt_start = datetime.combine(fecha_reserva, hora_inicio)
    dt_end = datetime.combine(fecha_reserva, hora_fin)
    if dt_end <= dt_start:
        dt_end = dt_end + timedelta(days=1)

    # Validación de rango 08:00 a 23:00
    window_start = datetime.combine(fecha_reserva, datetime.strptime('08:00', '%H:%M').time())
    if dt_start < window_start or dt_start.time() > datetime.strptime('23:00', '%H:%M').time():
        return jsonify({'error': 'Horario fuera de rango. Las reservas sólo pueden realizarse entre 08:00 y 23:00.'}), 400

    if dt_end.date() > fecha_reserva or dt_end.time() > datetime.strptime('23:59', '%H:%M').time():
        return jsonify({'error': 'La reserva debe finalizar antes de las 24:00 del mismo día.'}), 400

    # Validar cancha
    cancha = Cancha.query.get(id_cancha)
    if not cancha or not cancha.activa:
        return jsonify({'error': 'Cancha no existe o no está activa'}), 400

    # Duración fija de 60 minutos para todas las canchas
    duracion_minutos = 60

    expected_end = dt_start + timedelta(minutes=duracion_minutos)
    if expected_end != dt_end:
        return jsonify({'error': f'La reserva debe durar {duracion_minutos} minutos'}), 400

    # Verificar disponibilidad (excluyendo la reserva actual)
    candidate_dates = [fecha_reserva, fecha_reserva - timedelta(days=1)]
    existing_reservas = Reserva.query.filter(
        Reserva.id_cancha == id_cancha,
        Reserva.fecha_reserva.in_(candidate_dates),
        Reserva.id_reserva != id_reserva  # Excluir la reserva actual
    ).all()

    def to_dt_interval_res(res):
        s = datetime.combine(res.fecha_reserva, res.hora_inicio)
        e = datetime.combine(res.fecha_reserva, res.hora_fin)
        if e <= s:
            e = e + timedelta(days=1)
        return s, e

    for ex in existing_reservas:
        s_ex, e_ex = to_dt_interval_res(ex)
        if dt_start < e_ex and s_ex < dt_end:
            return jsonify({'error': 'Ya existe una reserva en ese horario'}), 400

    # Verificar partidos
    existing_partidos = Partido.query.filter(
        Partido.id_cancha == id_cancha,
        Partido.fecha_partido.in_(candidate_dates)
    ).all()

    def to_dt_interval_part(p):
        s = datetime.combine(p.fecha_partido, p.hora_inicio)
        e = datetime.combine(p.fecha_partido, p.hora_fin)
        if e <= s:
            e = e + timedelta(days=1)
        return s, e

    for p in existing_partidos:
        s_p, e_p = to_dt_interval_part(p)
        if dt_start < e_p and s_p < dt_end:
            return jsonify({'error': 'Ya existe un partido en ese horario'}), 400

    # Actualizar campos de la reserva
    r.fecha_reserva = fecha_reserva
    r.hora_inicio = hora_inicio
    r.hora_fin = hora_fin
    r.id_cancha = id_cancha

    # Procesar servicios adicionales (verificar si incluye iluminación)
    tiene_iluminacion = False
    
    # Si se actualizan servicios, verificar si incluye iluminación
    if nuevos_servicios is not None:
        for svc in nuevos_servicios:
            id_servicio = int(svc.get('id_servicio'))
            servicio = ServicioAdicional.query.get(id_servicio)
            if servicio and 'iluminación' in servicio.nombre.lower():
                tiene_iluminacion = True
                break
    
    # Si NO se están actualizando servicios, verificar los existentes
    if nuevos_servicios is None:
        for rs in r.reservas_servicios:
            if rs.servicio_adicional and 'iluminación' in rs.servicio_adicional.nombre.lower():
                tiene_iluminacion = True
                break
    
    # Si la reserva comienza a las 18:00 o después, iluminación es OBLIGATORIA
    if hora_inicio >= datetime.strptime('18:00', '%H:%M').time() and not tiene_iluminacion:
        # Buscar el servicio de iluminación
        servicio_ilum = ServicioAdicional.query.filter(
            ServicioAdicional.nombre.ilike('%iluminación%'),
            ServicioAdicional.activo == True
        ).first()
        
        if servicio_ilum:
            # Si se están actualizando servicios, agregarlo a la lista
            if nuevos_servicios is not None:
                nuevos_servicios.append({'id_servicio': servicio_ilum.id_servicio, 'cantidad': 1})
            else:
                # Si no, crear la lista con solo iluminación
                nuevos_servicios = [{'id_servicio': servicio_ilum.id_servicio, 'cantidad': 1}]
            tiene_iluminacion = True
    
    r.usa_iluminacion = tiene_iluminacion

    # Recalcular precio total
    precio_base = Decimal(str(cancha.precio_hora or 0)) * Decimal(str(duracion_minutos)) / Decimal('60')
    
    # Aplicar incremento del 15% para sábados (5) y domingos (6)
    dia_semana = r.fecha_reserva.weekday()
    if dia_semana == 5 or dia_semana == 6:  # Sábado=5, Domingo=6
        precio_base = precio_base * Decimal('1.15')

    # Actualizar servicios adicionales
    if nuevos_servicios is not None:
        # Eliminar servicios anteriores
        ReservaServicio.query.filter_by(id_reserva=id_reserva).delete()
        
        precio_servicios = Decimal('0')
        for svc in nuevos_servicios:
            id_servicio = int(svc.get('id_servicio'))
            cantidad = int(svc.get('cantidad', 1))
            servicio = ServicioAdicional.query.get(id_servicio)
            if servicio and servicio.activo:
                rs = ReservaServicio(id_reserva=id_reserva, id_servicio=id_servicio, cantidad=cantidad)
                db.session.add(rs)
                precio_servicios += Decimal(str(servicio.precio_adicional or 0)) * Decimal(str(cantidad))
    else:
        # Recalcular servicios existentes
        precio_servicios = Decimal('0')
        for rs in r.reservas_servicios:
            precio_servicios += Decimal(str(rs.servicio_adicional.precio_adicional or 0)) * Decimal(str(rs.cantidad or 1))

    r.precio_total = precio_base + precio_servicios

    db.session.commit()

    return jsonify({
        'id_reserva': r.id_reserva,
        'mensaje': 'Reserva actualizada exitosamente',
        'precio_total': str(r.precio_total)
    }), 200


@bp.route('/<int:id_reserva>', methods=['DELETE'])
def delete_reserva(id_reserva):
    r = Reserva.query.get(id_reserva)
    if not r:
        return jsonify({'error': 'Reserva no encontrada'}), 404
    try:
        db.session.delete(r)
        db.session.commit()
        return jsonify({'ok': True}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': 'Error al eliminar reserva'}), 500


@bp.route('/<int:id_reserva>', methods=['GET'])
def get_reserva(id_reserva):
    r = Reserva.query.get(id_reserva)
    if not r:
        return jsonify({'error': 'Reserva no encontrada'}), 404
    
    # Obtener información de la cancha y deporte
    cancha = Cancha.query.get(r.id_cancha)
    deporte = None
    if cancha and hasattr(cancha, 'id_deporte') and cancha.id_deporte:
        deporte = Deporte.query.get(cancha.id_deporte)
    
    # Obtener información del cliente
    cliente = Cliente.query.get(r.id_cliente)
    
    # Obtener servicios adicionales con detalles completos
    servicios = []
    try:
        reserva_servicios = ReservaServicio.query.filter_by(id_reserva=r.id_reserva).all()
        for rs in reserva_servicios:
            servicio = ServicioAdicional.query.get(rs.id_servicio)
            if servicio:
                servicios.append({
                    'id_servicio': rs.id_servicio,
                    'cantidad': rs.cantidad,
                    'nombre': servicio.nombre,
                    'precio_adicional': str(servicio.precio_adicional)
                })
    except Exception as e:
        print(f'Error al obtener servicios: {e}')
        servicios = []
    
    out = {
        'id_reserva': r.id_reserva,
        'id_cliente': r.id_cliente,
        'id_cancha': r.id_cancha,
        'fecha_reserva': r.fecha_reserva.isoformat(),
        'hora_inicio': r.hora_inicio.strftime('%H:%M'),
        'hora_fin': r.hora_fin.strftime('%H:%M'),
        'usa_iluminacion': bool(r.usa_iluminacion),
        'precio_total': str(r.precio_total),
        'estado': r.estado if hasattr(r, 'estado') else 'Pendiente',
        'servicios_adicionales': servicios,
        # Información adicional
        'nombre_cancha': cancha.nombre if cancha else None,
        'deporte': deporte.nombre if deporte else None,
        # incluir información de pago (último pago) para facilitar edición/pago desde el cliente
        'pago': None
    }
    # buscar último pago asociado
    pagos = Pago.query.filter_by(id_reserva=r.id_reserva).order_by(Pago.fecha_pago).all() if r else []
    if pagos and len(pagos) > 0:
        p = pagos[-1]
        metodo = MetodoPago.query.get(p.id_metodo)
        out['pago'] = {'id_pago': p.id_pago, 'id_metodo': p.id_metodo, 'metodo_nombre': metodo.nombre if metodo else None, 'monto': str(p.monto)}

    return jsonify(out)


@bp.route('/check', methods=['GET'])
def check_disponibilidad():
    """Verifica si un intervalo en una cancha y fecha está disponible.

    Query params esperados: id_cancha, fecha_reserva (YYYY-MM-DD), hora_inicio (HH:MM), hora_fin (HH:MM)
    Retorna JSON { available: True } o { available: False, reason: '...' }
    """
    try:
        id_cancha = int(request.args.get('id_cancha'))
        fecha_reserva = date_from_str(request.args.get('fecha_reserva'))
        hora_inicio = time_from_str(request.args.get('hora_inicio'))
        hora_fin = time_from_str(request.args.get('hora_fin'))
    except Exception:
        return jsonify({'error': 'Parámetros inválidos. id_cancha int, fecha: YYYY-MM-DD, horas: HH:MM'}), 400

    # Validar minutos en 00 o 30 y permitir cruce a día siguiente hasta 01:00
    if hora_inicio.minute not in (0, 30) or hora_fin.minute not in (0, 30):
        return jsonify({'available': False, 'reason': 'HORAS_DEBEN_TENER_00_O_30'}), 200

    dt_start = datetime.combine(fecha_reserva, hora_inicio)
    dt_end = datetime.combine(fecha_reserva, hora_fin)
    if dt_end <= dt_start:
        dt_end = dt_end + timedelta(days=1)

    window_start = datetime.combine(fecha_reserva, datetime.strptime('08:00', '%H:%M').time())
    window_end = datetime.combine(fecha_reserva + timedelta(days=1), datetime.strptime('01:00', '%H:%M').time())
    if dt_start < window_start or dt_end > window_end:
        return jsonify({'available': False, 'reason': 'HORARIO_FUERA_RANGO_08_01'}), 200

    cancha = Cancha.query.get(id_cancha)
    if not cancha or not cancha.activa:
        return jsonify({'available': False, 'reason': 'cancha_no_existente_o_inactiva'}), 200

    # Duración fija de 60 minutos para todas las canchas
    duracion_minutos = 60
    expected_end = dt_start + timedelta(minutes=duracion_minutos)
    if expected_end != dt_end:
        return jsonify({'available': False, 'reason': f'DURACION_ESPERADA_{duracion_minutos}_MIN'}), 200

    # Si hay horarios definidos para la cancha, validar que el horario solicitado esté contenido
    horarios = HorarioDisponible.query.filter_by(id_cancha=id_cancha).all()
    if horarios:
        weekday_es = ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'][fecha_reserva.weekday()]
        ok = False
        for h in horarios:
            if h.dia_semana and h.dia_semana.lower() != weekday_es.lower():
                continue
            if (h.hora_inicio <= hora_inicio) and (h.hora_fin >= hora_fin) and h.disponible:
                ok = True
                break
        if not ok:
            return jsonify({'available': False, 'reason': 'HORARIO_DISPONIBLE: La cancha no tiene un horario que cubra el intervalo solicitado'}), 200

    # Verificar solapamientos con otras reservas y partidos (considerar día anterior para cruces de medianoche)
    candidate_dates = [fecha_reserva, fecha_reserva - timedelta(days=1)]
    existing_reservas = Reserva.query.filter(
        Reserva.id_cancha == id_cancha,
        Reserva.fecha_reserva.in_(candidate_dates)
    ).all()
    def to_dt_interval_res(res):
        s = datetime.combine(res.fecha_reserva, res.hora_inicio)
        e = datetime.combine(res.fecha_reserva, res.hora_fin)
        if e <= s:
            e = e + timedelta(days=1)
        return s, e
    for ex in existing_reservas:
        s_ex, e_ex = to_dt_interval_res(ex)
        if dt_start < e_ex and s_ex < dt_end:
            return jsonify({'available': False, 'reason': 'RESERVAS: Ya existe una reserva en ese horario para la cancha seleccionada'}), 200

    existing_partidos = Partido.query.filter(
        Partido.id_cancha == id_cancha,
        Partido.fecha_partido.in_(candidate_dates)
    ).all()
    def to_dt_interval_part(p):
        s = datetime.combine(p.fecha_partido, p.hora_inicio)
        e = datetime.combine(p.fecha_partido, p.hora_fin)
        if e <= s:
            e = e + timedelta(days=1)
        return s, e
    for p in existing_partidos:
        s_p, e_p = to_dt_interval_part(p)
        if dt_start < e_p and s_p < dt_end:
            return jsonify({'available': False, 'reason': 'PARTIDOS: Ya existe un partido en ese horario para la cancha seleccionada'}), 200

    # Verificar si la iluminación será obligatoria (desde las 18:00)
    iluminacion_obligatoria = hora_inicio >= datetime.strptime('18:00', '%H:%M').time()
    
    return jsonify({
        'available': True,
        'iluminacion_obligatoria': iluminacion_obligatoria
    }), 200
