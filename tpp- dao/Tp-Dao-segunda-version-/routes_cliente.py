from flask import Blueprint, request, jsonify
from models import Cliente, Reserva, ReservaServicio, Pago
from app import db
import re

bp = Blueprint('clientes', __name__)


def validar_dni(dni):
    """Valida que el DNI contenga solo números."""
    if not dni:
        return False, "DNI es obligatorio"
    if not re.match(r'^\d+$', dni):
        return False, "DNI debe contener solo números"
    return True, None


def validar_nombre(nombre):
    """Valida que el nombre contenga solo letras y espacios."""
    if not nombre:
        return False, "Nombre es obligatorio"
    if not re.match(r'^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$', nombre):
        return False, "Nombre debe contener solo letras"
    return True, None


def validar_apellido(apellido):
    """Valida que el apellido contenga solo letras y espacios."""
    if not apellido:
        return False, "Apellido es obligatorio"
    if not re.match(r'^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$', apellido):
        return False, "Apellido debe contener solo letras"
    return True, None


def validar_telefono(telefono):
    """Valida que el teléfono contenga solo números y opcionalmente un + al inicio."""
    if not telefono:
        return True, None  # teléfono es opcional
    if not re.match(r'^\+?\d+$', telefono):
        return False, "Teléfono debe contener solo números (opcionalmente un + al inicio)"
    return True, None


def cliente_to_dict(c: Cliente):
    return {
        'id_cliente': c.id_cliente,
        'dni': c.dni,
        'nombre': c.nombre,
        'apellido': c.apellido,
        'telefono': c.telefono,
        'email': c.email,
        'activo': c.activo,
    }


@bp.route('/', methods=['GET'])
def get_clientes():
    # Por defecto devolvemos solo clientes activos. Pasar ?all=true para incluir inactivos.
    include_all = request.args.get('all', 'false').lower() == 'true'
    if include_all:
        clientes = Cliente.query.order_by(Cliente.id_cliente).all()
    else:
        clientes = Cliente.query.filter_by(activo=True).order_by(Cliente.id_cliente).all()
    return jsonify([cliente_to_dict(c) for c in clientes])


@bp.route('/<int:id_cliente>', methods=['GET'])
def get_cliente(id_cliente):
    c = Cliente.query.get_or_404(id_cliente)
    return jsonify(cliente_to_dict(c))


@bp.route('/', methods=['POST'])
def create_cliente():
    data = request.get_json() or {}
    dni = data.get('dni')
    nombre = data.get('nombre')
    apellido = data.get('apellido')
    telefono = data.get('telefono')
    email = data.get('email')
    activo = data.get('activo', True)

    # Validar campos requeridos y formato
    es_valido, error = validar_dni(dni)
    if not es_valido:
        return jsonify({'error': error}), 400

    es_valido, error = validar_nombre(nombre)
    if not es_valido:
        return jsonify({'error': error}), 400

    es_valido, error = validar_apellido(apellido)
    if not es_valido:
        return jsonify({'error': error}), 400

    es_valido, error = validar_telefono(telefono)
    if not es_valido:
        return jsonify({'error': error}), 400

    # Validar unicidad de dni y email
    if Cliente.query.filter_by(dni=dni).first():
        return jsonify({'error': 'DNI ya registrado'}), 400
    if email and Cliente.query.filter_by(email=email).first():
        return jsonify({'error': 'Email ya registrado'}), 400

    cliente = Cliente(dni=dni, nombre=nombre, apellido=apellido, telefono=telefono, email=email, activo=bool(activo))
    db.session.add(cliente)
    db.session.commit()

    return jsonify(cliente_to_dict(cliente)), 201


@bp.route('/<int:id_cliente>', methods=['PUT'])
def update_cliente(id_cliente):
    cliente = Cliente.query.get_or_404(id_cliente)
    data = request.get_json() or {}

    dni = data.get('dni')
    email = data.get('email')
    nombre = data.get('nombre')
    apellido = data.get('apellido')
    telefono = data.get('telefono')

    # Validar formato de DNI si se intenta actualizar
    if dni:
        es_valido, error = validar_dni(dni)
        if not es_valido:
            return jsonify({'error': error}), 400
        if dni != cliente.dni:
            if Cliente.query.filter(Cliente.dni == dni, Cliente.id_cliente != cliente.id_cliente).first():
                return jsonify({'error': 'DNI ya registrado por otro cliente'}), 400
            cliente.dni = dni

    # Validar formato de nombre si se intenta actualizar
    if nombre:
        es_valido, error = validar_nombre(nombre)
        if not es_valido:
            return jsonify({'error': error}), 400
        cliente.nombre = nombre

    # Validar formato de apellido si se intenta actualizar
    if apellido:
        es_valido, error = validar_apellido(apellido)
        if not es_valido:
            return jsonify({'error': error}), 400
        cliente.apellido = apellido

    # Validar formato de teléfono si se intenta actualizar
    if telefono:
        es_valido, error = validar_telefono(telefono)
        if not es_valido:
            return jsonify({'error': error}), 400
        cliente.telefono = telefono

    # Validar unicidad de email si se intenta actualizar
    if email and email != cliente.email:
        if Cliente.query.filter(Cliente.email == email, Cliente.id_cliente != cliente.id_cliente).first():
            return jsonify({'error': 'Email ya registrado por otro cliente'}), 400
        cliente.email = email

    # Actualizar campo activo si se proporciona
    if 'activo' in data:
        cliente.activo = data.get('activo')

    db.session.commit()
    return jsonify(cliente_to_dict(cliente))


@bp.route('/<int:id_cliente>', methods=['DELETE'])
def delete_cliente(id_cliente):
    cliente = Cliente.query.get_or_404(id_cliente)
    # Por defecto eliminamos físicamente al cliente (hard delete) cuando se solicita eliminar
    hard = request.args.get('hard', 'true').lower() == 'true'
    if not hard:
        # soft-delete: desactivar
        cliente.activo = False
        db.session.commit()
        return jsonify({'message': 'Cliente desactivado'})

    # Hard delete dentro de transacción: eliminar dependencias y finalmente el cliente
    try:
        reservas = Reserva.query.filter_by(id_cliente=id_cliente).all()
        for r in reservas:
            # eliminar servicios y pagos vinculados a la reserva
            ReservaServicio.query.filter_by(id_reserva=r.id_reserva).delete()
            Pago.query.filter_by(id_reserva=r.id_reserva).delete()

        # eliminar reservas del cliente
        Reserva.query.filter_by(id_cliente=id_cliente).delete()

        # eliminar cliente
        db.session.delete(cliente)
        db.session.commit()
        return jsonify({'message': 'Cliente eliminado definitivamente'})
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': 'Error al eliminar cliente', 'details': str(e)}), 500
