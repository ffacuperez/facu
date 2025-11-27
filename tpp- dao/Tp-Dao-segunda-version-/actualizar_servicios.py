"""
Script para configurar servicios adicionales correctamente:
- Iluminación: servicio GLOBAL (sin id_deporte) para todas las canchas
- Paletas/Raquetas: servicio específico para Tenis y Pádel
"""
import sqlite3
import os

base_dir = os.path.abspath(os.path.dirname(__file__))
db_path = os.path.join(base_dir, 'reservas.db')

print(f'Conectando a: {db_path}\n')
conn = sqlite3.connect(db_path)
cursor = conn.cursor()

try:
    # Obtener IDs de deportes
    cursor.execute("SELECT id_deporte, nombre FROM deportes")
    deportes = {row[1]: row[0] for row in cursor.fetchall()}
    
    tenis_id = deportes.get('Tenis')
    padel_id = deportes.get('Pádel')
    
    print(f'Deportes encontrados:')
    for nombre, id_dep in deportes.items():
        print(f'  {nombre}: ID {id_dep}')
    
    # Eliminar todos los servicios existentes
    print('\nEliminando servicios existentes...')
    cursor.execute("DELETE FROM servicios_adicionales")
    
    # Crear servicios nuevos
    servicios = [
        # Iluminación - GLOBAL (id_deporte = NULL) para todas las canchas
        ('Iluminación (por hora)', 400, 1, None),
        
        # Raquetas - Específico para Tenis
        ('Alquiler de Raquetas', 200, 1, tenis_id),
        
        # Paletas - Específico para Pádel  
        ('Alquiler de Paletas', 200, 1, padel_id),
    ]
    
    print('\nInsertando servicios:')
    for servicio in servicios:
        nombre, precio, activo, id_deporte = servicio
        deporte_info = f"Deporte ID: {id_deporte}" if id_deporte else "GLOBAL (todas las canchas)"
        print(f'  - {nombre}: ${precio} ({deporte_info})')
    
    cursor.executemany('''
        INSERT INTO servicios_adicionales (nombre, precio_adicional, activo, id_deporte)
        VALUES (?, ?, ?, ?)
    ''', servicios)
    
    conn.commit()
    
    print('\n✅ Servicios configurados exitosamente!')
    
    # Mostrar resumen
    print('\n📋 Servicios en la base de datos:')
    cursor.execute("""
        SELECT sa.id_servicio, sa.nombre, sa.precio_adicional, sa.activo, 
               d.nombre as deporte_nombre
        FROM servicios_adicionales sa
        LEFT JOIN deportes d ON sa.id_deporte = d.id_deporte
        ORDER BY sa.id_deporte IS NULL DESC, sa.id_servicio
    """)
    
    for row in cursor.fetchall():
        id_serv, nombre, precio, activo, deporte = row
        deporte_info = deporte if deporte else "GLOBAL"
        estado = "✓" if activo else "✗"
        print(f'   [{estado}] ID {id_serv}: {nombre} - ${precio} - [{deporte_info}]')

except Exception as e:
    print(f'\n❌ Error: {e}')
    conn.rollback()
    raise
finally:
    conn.close()
