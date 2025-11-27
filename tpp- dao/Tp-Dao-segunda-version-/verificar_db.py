"""
Verificar estado de la base de datos
"""
import sqlite3
import os

base_dir = os.path.abspath(os.path.dirname(__file__))
db_path = os.path.join(base_dir, 'reservas.db')

print(f'Conectando a: {db_path}\n')
conn = sqlite3.connect(db_path)
cursor = conn.cursor()

try:
    # Verificar clientes
    print('=' * 60)
    print('CLIENTES:')
    print('=' * 60)
    cursor.execute("SELECT COUNT(*) FROM clientes")
    count = cursor.fetchone()[0]
    print(f'Total de clientes: {count}\n')
    
    if count > 0:
        cursor.execute("SELECT id_cliente, nombre, apellido, dni FROM clientes LIMIT 10")
        for row in cursor.fetchall():
            print(f'  ID {row[0]}: {row[1]} {row[2]} (DNI: {row[3]})')
    else:
        print('  ⚠️ NO HAY CLIENTES EN LA BASE DE DATOS')
    
    # Verificar deportes
    print('\n' + '=' * 60)
    print('DEPORTES:')
    print('=' * 60)
    cursor.execute("SELECT COUNT(*) FROM deportes")
    count = cursor.fetchone()[0]
    print(f'Total de deportes: {count}\n')
    
    if count > 0:
        cursor.execute("SELECT id_deporte, nombre, duracion_minutos FROM deportes")
        for row in cursor.fetchall():
            print(f'  ID {row[0]}: {row[1]} ({row[2]} minutos)')
    else:
        print('  ⚠️ NO HAY DEPORTES EN LA BASE DE DATOS')
    
    # Verificar canchas
    print('\n' + '=' * 60)
    print('CANCHAS:')
    print('=' * 60)
    cursor.execute("SELECT COUNT(*) FROM canchas")
    count = cursor.fetchone()[0]
    print(f'Total de canchas: {count}\n')
    
    if count > 0:
        cursor.execute("SELECT id_cancha, nombre, tipo_deporte, precio_hora FROM canchas")
        for row in cursor.fetchall():
            print(f'  ID {row[0]}: {row[1]} - {row[2]} (${row[3]}/h)')
    else:
        print('  ⚠️ NO HAY CANCHAS EN LA BASE DE DATOS')
    
    # Verificar servicios
    print('\n' + '=' * 60)
    print('SERVICIOS ADICIONALES:')
    print('=' * 60)
    cursor.execute("SELECT COUNT(*) FROM servicios_adicionales")
    count = cursor.fetchone()[0]
    print(f'Total de servicios: {count}\n')
    
    if count > 0:
        cursor.execute("""
            SELECT sa.id_servicio, sa.nombre, sa.precio_adicional, d.nombre as deporte
            FROM servicios_adicionales sa
            LEFT JOIN deportes d ON sa.id_deporte = d.id_deporte
        """)
        for row in cursor.fetchall():
            deporte_info = row[3] if row[3] else "GLOBAL"
            print(f'  ID {row[0]}: {row[1]} - ${row[2]} [{deporte_info}]')
    else:
        print('  ⚠️ NO HAY SERVICIOS EN LA BASE DE DATOS')
    
    # Verificar reservas
    print('\n' + '=' * 60)
    print('RESERVAS:')
    print('=' * 60)
    cursor.execute("SELECT COUNT(*) FROM reservas")
    count = cursor.fetchone()[0]
    print(f'Total de reservas: {count}')

except Exception as e:
    print(f'\n❌ Error: {e}')
    import traceback
    traceback.print_exc()
finally:
    conn.close()
