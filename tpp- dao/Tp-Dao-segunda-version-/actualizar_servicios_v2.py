"""
Script para actualizar servicios adicionales con las nuevas reglas:
- Iluminación: GLOBAL (sin selector de cantidad, solo checkbox)
- Fútbol: Pelota (1-2), Pecheras (según tipo de cancha: 5, 7 u 11)
- Tenis/Pádel: Pack de 3 pelotas (0-3), Alquiler de paletas (1-4)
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
    
    futbol_id = deportes.get('Fútbol')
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
        # ===== GLOBAL =====
        ('Iluminación (por hora)', 400, 1, None),
        
        # ===== FÚTBOL =====
        ('Pelota', 300, 1, futbol_id),
        ('Pecheras Fútbol 5', 500, 1, futbol_id),
        ('Pecheras Fútbol 7', 700, 1, futbol_id),
        ('Pecheras Fútbol 11', 1100, 1, futbol_id),
        
        # ===== TENIS =====
        ('Pack de 3 Pelotas', 400, 1, tenis_id),
        ('Alquiler de Paletas', 200, 1, tenis_id),
        
        # ===== PÁDEL =====
        ('Pack de 3 Pelotas', 400, 1, padel_id),
        ('Alquiler de Paletas', 200, 1, padel_id),
    ]
    
    print('\nInsertando servicios:')
    for servicio in servicios:
        nombre, precio, activo, id_deporte = servicio
        deporte_info = f"Deporte ID: {id_deporte}" if id_deporte else "GLOBAL"
        print(f'  - {nombre}: ${precio} ({deporte_info})')
    
    cursor.executemany('''
        INSERT INTO servicios_adicionales (nombre, precio_adicional, activo, id_deporte)
        VALUES (?, ?, ?, ?)
    ''', servicios)
    
    conn.commit()
    
    # Verificar
    print('\n' + '='*60)
    print('SERVICIOS CREADOS:')
    print('='*60)
    cursor.execute('''
        SELECT sa.id_servicio, sa.nombre, sa.precio_adicional, sa.activo,
               COALESCE(d.nombre, 'GLOBAL') as deporte
        FROM servicios_adicionales sa
        LEFT JOIN deportes d ON sa.id_deporte = d.id_deporte
        ORDER BY 
            CASE WHEN sa.id_deporte IS NULL THEN 0 ELSE 1 END,
            sa.id_deporte,
            sa.nombre
    ''')
    
    for row in cursor.fetchall():
        id_servicio, nombre, precio, activo, deporte = row
        estado = "✓" if activo else "✗"
        print(f'{estado} ID {id_servicio}: {nombre} - ${precio} [{deporte}]')
    
    print('\n✅ Servicios actualizados exitosamente!')
    
except Exception as e:
    print(f'\n❌ Error: {e}')
    conn.rollback()
finally:
    conn.close()
