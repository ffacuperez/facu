"""
Script para actualizar las canchas usando SQL directo
"""
import sqlite3
import os

# Ruta a la base de datos
base_dir = os.path.abspath(os.path.dirname(__file__))
db_path = os.path.join(base_dir, 'reservas.db')

print(f'Conectando a: {db_path}')
conn = sqlite3.connect(db_path)
cursor = conn.cursor()

try:
    # Obtener IDs de deportes
    cursor.execute("SELECT id_deporte, nombre FROM deportes WHERE nombre IN ('Fútbol', 'Tenis', 'Pádel')")
    deportes = {row[1]: row[0] for row in cursor.fetchall()}
    
    if len(deportes) < 3:
        print('❌ Error: Faltan deportes en la base de datos')
        print(f'Encontrados: {list(deportes.keys())}')
        exit(1)
    
    futbol_id = deportes['Fútbol']
    tenis_id = deportes['Tenis']
    padel_id = deportes['Pádel']
    
    print(f'\nDeportes encontrados:')
    print(f'  Fútbol ID: {futbol_id}')
    print(f'  Tenis ID: {tenis_id}')
    print(f'  Pádel ID: {padel_id}')
    
    # Eliminar todas las canchas existentes
    print('\nEliminando canchas existentes...')
    cursor.execute("DELETE FROM canchas")
    print(f'  {cursor.rowcount} canchas eliminadas')
    
    # Crear nuevas canchas
    nuevas_canchas = [
        # Fútbol - 3 canchas de sintético
        ('Cancha Fútbol 5', 'Fútbol', futbol_id, 'Sintético', 1500, 500, 1, 1),
        ('Cancha Fútbol 7', 'Fútbol', futbol_id, 'Sintético', 2000, 600, 1, 1),
        ('Cancha Fútbol 11', 'Fútbol', futbol_id, 'Sintético', 3000, 800, 1, 1),
        
        # Tenis - 2 canchas
        ('Cancha Tenis 1', 'Tenis', tenis_id, 'Polvo de Ladrillo', 800, 300, 1, 1),
        ('Cancha Tenis 2', 'Tenis', tenis_id, 'Cemento', 700, 300, 1, 1),
        
        # Pádel - 4 canchas
        ('Cancha Pádel 1', 'Pádel', padel_id, 'Césped Sintético', 1200, 400, 1, 1),
        ('Cancha Pádel 2', 'Pádel', padel_id, 'Césped Sintético', 1200, 400, 1, 1),
        ('Cancha Pádel 3', 'Pádel', padel_id, 'Césped Sintético', 1200, 400, 1, 1),
        ('Cancha Pádel 4', 'Pádel', padel_id, 'Césped Sintético', 1200, 400, 1, 1),
    ]
    
    print('\nInsertando nuevas canchas...')
    cursor.executemany('''
        INSERT INTO canchas (nombre, tipo_deporte, id_deporte, superficie, precio_hora, precio_iluminacion, iluminacion, activa)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ''', nuevas_canchas)
    
    # Commit de cambios
    conn.commit()
    
    print('\n✅ Canchas actualizadas exitosamente!')
    print('\n📊 Resumen:')
    print(f'   Fútbol: 3 canchas (Fútbol 5, 7, 11) - Sintético')
    print(f'   Tenis: 2 canchas (Tenis 1, 2)')
    print(f'   Pádel: 4 canchas (Pádel 1, 2, 3, 4)')
    print(f'\n   Total: {len(nuevas_canchas)} canchas creadas')
    
    # Mostrar las canchas creadas
    print('\n📋 Canchas en la base de datos:')
    cursor.execute("SELECT id_cancha, nombre, tipo_deporte, superficie, precio_hora FROM canchas ORDER BY id_deporte, id_cancha")
    for row in cursor.fetchall():
        print(f'   ID {row[0]}: {row[1]} - {row[2]} - {row[3]} - ${row[4]}/h')

except Exception as e:
    print(f'\n❌ Error: {e}')
    conn.rollback()
    raise
finally:
    conn.close()
