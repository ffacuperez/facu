"""
Script para actualizar las canchas según los nuevos requerimientos:
- Fútbol: 3 canchas (Fútbol 5, Fútbol 7, Fútbol 11) - todas de sintético
- Tenis: 2 canchas (Tenis 1 y Tenis 2)
- Pádel: 4 canchas (Pádel 1, 2, 3 y 4)
"""

import sys
import os

# Asegurar que el directorio actual está en el path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

def main():
    from app import create_app
    from extensions import db
    from models import Cancha, Deporte
    
    app = create_app()
    
    with app.app_context():
        # Obtener los deportes
        futbol = Deporte.query.filter_by(nombre='Fútbol').first()
        tenis = Deporte.query.filter_by(nombre='Tenis').first()
        padel = Deporte.query.filter_by(nombre='Pádel').first()
        
        if not futbol or not tenis or not padel:
            print('❌ Error: Faltan deportes en la base de datos')
            print(f'Fútbol: {futbol}')
            print(f'Tenis: {tenis}')
            print(f'Pádel: {padel}')
            return
        
        # Eliminar todas las canchas existentes
        print('Eliminando canchas existentes...')
        Cancha.query.delete()
        
        # Crear nuevas canchas
        nuevas_canchas = [
            # Fútbol - 3 canchas de sintético
            Cancha(
                nombre='Cancha Fútbol 5',
                tipo_deporte='Fútbol',
                id_deporte=futbol.id_deporte,
                superficie='Sintético',
                precio_hora=1500,
                iluminacion=True,
                precio_iluminacion=500,
                activa=True
            ),
            Cancha(
                nombre='Cancha Fútbol 7',
                tipo_deporte='Fútbol',
                id_deporte=futbol.id_deporte,
                superficie='Sintético',
                precio_hora=2000,
                iluminacion=True,
                precio_iluminacion=600,
                activa=True
            ),
            Cancha(
                nombre='Cancha Fútbol 11',
                tipo_deporte='Fútbol',
                id_deporte=futbol.id_deporte,
                superficie='Sintético',
                precio_hora=3000,
                iluminacion=True,
                precio_iluminacion=800,
                activa=True
            ),
            
            # Tenis - 2 canchas
            Cancha(
                nombre='Cancha Tenis 1',
                tipo_deporte='Tenis',
                id_deporte=tenis.id_deporte,
                superficie='Polvo de Ladrillo',
                precio_hora=800,
                iluminacion=True,
                precio_iluminacion=300,
                activa=True
            ),
            Cancha(
                nombre='Cancha Tenis 2',
                tipo_deporte='Tenis',
                id_deporte=tenis.id_deporte,
                superficie='Cemento',
                precio_hora=700,
                iluminacion=True,
                precio_iluminacion=300,
                activa=True
            ),
            
            # Pádel - 4 canchas
            Cancha(
                nombre='Cancha Pádel 1',
                tipo_deporte='Pádel',
                id_deporte=padel.id_deporte,
                superficie='Césped Sintético',
                precio_hora=1200,
                iluminacion=True,
                precio_iluminacion=400,
                activa=True
            ),
            Cancha(
                nombre='Cancha Pádel 2',
                tipo_deporte='Pádel',
                id_deporte=padel.id_deporte,
                superficie='Césped Sintético',
                precio_hora=1200,
                iluminacion=True,
                precio_iluminacion=400,
                activa=True
            ),
            Cancha(
                nombre='Cancha Pádel 3',
                tipo_deporte='Pádel',
                id_deporte=padel.id_deporte,
                superficie='Césped Sintético',
                precio_hora=1200,
                iluminacion=True,
                precio_iluminacion=400,
                activa=True
            ),
            Cancha(
                nombre='Cancha Pádel 4',
                tipo_deporte='Pádel',
                id_deporte=padel.id_deporte,
                superficie='Césped Sintético',
                precio_hora=1200,
                iluminacion=True,
                precio_iluminacion=400,
                activa=True
            ),
        ]
        
        # Agregar todas las canchas
        db.session.add_all(nuevas_canchas)
        db.session.commit()
        
        print('\n✅ Canchas actualizadas exitosamente!')
        print('\n📊 Resumen:')
        print(f'   Fútbol: 3 canchas (Fútbol 5, 7, 11) - Sintético')
        print(f'   Tenis: 2 canchas (Tenis 1, 2)')
        print(f'   Pádel: 4 canchas (Pádel 1, 2, 3, 4)')
        print(f'\n   Total: {len(nuevas_canchas)} canchas')

if __name__ == '__main__':
    main()
