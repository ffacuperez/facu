from app import create_app
from extensions import db
from models import ServicioAdicional

app = create_app()
with app.app_context():
    s = ServicioAdicional.query.filter(ServicioAdicional.nombre.ilike('%iluminación%')).first()
    if s:
        print(f'✅ Servicio encontrado: {s.nombre}')
        print(f'   ID: {s.id_servicio}')
        print(f'   Precio: ${s.precio_adicional}')
        print(f'   Activo: {s.activo}')
    else:
        print('❌ No se encontró servicio de iluminación en la base de datos')
        print('\nListando todos los servicios:')
        todos = ServicioAdicional.query.all()
        for serv in todos:
            print(f'  - {serv.nombre} (ID: {serv.id_servicio}, Precio: ${serv.precio_adicional})')
