"""
Script para actualizar el nombre de iluminación
"""
import sqlite3
import os

base_dir = os.path.abspath(os.path.dirname(__file__))
db_path = os.path.join(base_dir, 'reservas.db')

conn = sqlite3.connect(db_path)
cursor = conn.cursor()

cursor.execute("UPDATE servicios_adicionales SET nombre = 'Iluminación' WHERE nombre LIKE '%Iluminación%'")
conn.commit()
print('✅ Nombre actualizado a: Iluminación')
conn.close()
