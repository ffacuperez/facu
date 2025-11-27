"""
Script para actualizar precios de canchas y servicios adicionales:

CANCHAS:
- Pádel (todas): $35,000 por turno
- Tenis (todas): $45,000 por turno  
- Fútbol 5: $60,000 por turno
- Fútbol 7: $85,000 por turno
- Fútbol 11: $150,000 por turno

SERVICIOS:
- Iluminación (todas): $7,000
- Pack de 3 Pelotas (Tenis/Pádel): $3,000
- Alquiler de Paletas (Tenis/Pádel): $2,000 por paleta
- Pelota Fútbol: $3,000 por pelota
- Pecheras (todas): $5,000
"""
import sqlite3
import os

base_dir = os.path.abspath(os.path.dirname(__file__))
db_path = os.path.join(base_dir, 'reservas.db')

print(f'Conectando a: {db_path}\n')
conn = sqlite3.connect(db_path)
cursor = conn.cursor()

try:
    print('='*70)
    print('ACTUALIZANDO PRECIOS DE CANCHAS')
    print('='*70)
    
    # Actualizar canchas de Pádel
    cursor.execute("""
        UPDATE canchas 
        SET precio_hora = 35000 
        WHERE nombre LIKE '%Pádel%' OR nombre LIKE '%Padel%'
    """)
    print(f'✓ Canchas de Pádel actualizadas a $35,000')
    
    # Actualizar canchas de Tenis
    cursor.execute("""
        UPDATE canchas 
        SET precio_hora = 45000 
        WHERE nombre LIKE '%Tenis%'
    """)
    print(f'✓ Canchas de Tenis actualizadas a $45,000')
    
    # Actualizar Fútbol 5
    cursor.execute("""
        UPDATE canchas 
        SET precio_hora = 60000 
        WHERE nombre LIKE '%Fútbol 5%' OR nombre LIKE '%Futbol 5%'
    """)
    print(f'✓ Canchas de Fútbol 5 actualizadas a $60,000')
    
    # Actualizar Fútbol 7
    cursor.execute("""
        UPDATE canchas 
        SET precio_hora = 85000 
        WHERE nombre LIKE '%Fútbol 7%' OR nombre LIKE '%Futbol 7%'
    """)
    print(f'✓ Canchas de Fútbol 7 actualizadas a $85,000')
    
    # Actualizar Fútbol 11
    cursor.execute("""
        UPDATE canchas 
        SET precio_hora = 150000 
        WHERE nombre LIKE '%Fútbol 11%' OR nombre LIKE '%Futbol 11%'
    """)
    print(f'✓ Canchas de Fútbol 11 actualizadas a $150,000')
    
    print('\n' + '='*70)
    print('ACTUALIZANDO PRECIOS DE SERVICIOS ADICIONALES')
    print('='*70)
    
    # Actualizar Iluminación
    cursor.execute("""
        UPDATE servicios_adicionales 
        SET precio_adicional = 7000 
        WHERE nombre LIKE '%Iluminación%' OR nombre LIKE '%Iluminacion%'
    """)
    print(f'✓ Iluminación actualizada a $7,000')
    
    # Actualizar Pack de 3 Pelotas
    cursor.execute("""
        UPDATE servicios_adicionales 
        SET precio_adicional = 3000 
        WHERE nombre LIKE '%Pack de 3 Pelotas%'
    """)
    print(f'✓ Pack de 3 Pelotas actualizado a $3,000')
    
    # Actualizar Alquiler de Paletas
    cursor.execute("""
        UPDATE servicios_adicionales 
        SET precio_adicional = 2000 
        WHERE nombre LIKE '%Alquiler de Paletas%'
    """)
    print(f'✓ Alquiler de Paletas actualizado a $2,000 por paleta')
    
    # Actualizar Pelota (Fútbol)
    cursor.execute("""
        UPDATE servicios_adicionales 
        SET precio_adicional = 3000 
        WHERE nombre = 'Pelota'
    """)
    print(f'✓ Pelota (Fútbol) actualizada a $3,000 por pelota')
    
    # Actualizar Pecheras (todas)
    cursor.execute("""
        UPDATE servicios_adicionales 
        SET precio_adicional = 5000 
        WHERE nombre LIKE '%Pecheras%'
    """)
    print(f'✓ Pecheras actualizadas a $5,000')
    
    conn.commit()
    
    # Verificar canchas
    print('\n' + '='*70)
    print('PRECIOS ACTUALIZADOS - CANCHAS:')
    print('='*70)
    cursor.execute("""
        SELECT c.nombre, c.precio_hora, d.nombre as deporte
        FROM canchas c
        LEFT JOIN deportes d ON c.id_deporte = d.id_deporte
        ORDER BY d.nombre, c.nombre
    """)
    
    for row in cursor.fetchall():
        nombre, precio, deporte = row
        print(f'{deporte:15} - {nombre:25} → ${precio:,.0f}')
    
    # Verificar servicios
    print('\n' + '='*70)
    print('PRECIOS ACTUALIZADOS - SERVICIOS ADICIONALES:')
    print('='*70)
    cursor.execute("""
        SELECT sa.nombre, sa.precio_adicional, COALESCE(d.nombre, 'GLOBAL') as categoria
        FROM servicios_adicionales sa
        LEFT JOIN deportes d ON sa.id_deporte = d.id_deporte
        ORDER BY 
            CASE WHEN sa.id_deporte IS NULL THEN 0 ELSE 1 END,
            sa.id_deporte,
            sa.nombre
    """)
    
    for row in cursor.fetchall():
        nombre, precio, categoria = row
        print(f'{categoria:15} - {nombre:30} → ${precio:,.0f}')
    
    print('\n✅ Todos los precios actualizados exitosamente!')
    
except Exception as e:
    print(f'\n❌ Error: {e}')
    conn.rollback()
finally:
    conn.close()
