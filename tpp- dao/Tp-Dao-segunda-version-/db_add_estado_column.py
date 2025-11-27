"""
Script para agregar la columna 'estado' a la tabla reservas
"""
import sqlite3
import os

# Ruta a la base de datos
db_path = os.path.join(os.path.dirname(__file__), 'reservas.db')

conn = sqlite3.connect(db_path)
cursor = conn.cursor()

try:
    # Verificar si la columna ya existe
    cursor.execute("PRAGMA table_info(reservas)")
    columns = [column[1] for column in cursor.fetchall()]
    
    if 'estado' not in columns:
        print("Agregando columna 'estado' a la tabla reservas...")
        cursor.execute("ALTER TABLE reservas ADD COLUMN estado VARCHAR(50) DEFAULT 'Pendiente'")
        
        # Actualizar reservas existentes basándose en si tienen pago
        print("Actualizando estados de reservas existentes...")
        cursor.execute("""
            UPDATE reservas 
            SET estado = CASE 
                WHEN id_reserva IN (SELECT DISTINCT id_reserva FROM pagos) THEN 'Pagado'
                ELSE 'Pendiente'
            END
        """)
        
        conn.commit()
        print("✅ Columna 'estado' agregada exitosamente")
        print(f"   Reservas actualizadas: {cursor.rowcount}")
    else:
        print("ℹ️  La columna 'estado' ya existe en la tabla reservas")
        
except sqlite3.Error as e:
    print(f"❌ Error al modificar la base de datos: {e}")
    conn.rollback()
finally:
    conn.close()

print("\n✅ Migración completada")
