"""
Script para actualizar las duraciones de todos los deportes a 60 minutos.
"""
from app import create_app, db
from models import Deporte

def update_duraciones():
    app = create_app()
    
    with app.app_context():
        # Obtener todos los deportes
        deportes = Deporte.query.all()
        
        print(f"Actualizando {len(deportes)} deportes a duración de 60 minutos...")
        
        for deporte in deportes:
            print(f"  - {deporte.nombre}: {deporte.duracion_minutos} min -> 60 min")
            deporte.duracion_minutos = 60
        
        db.session.commit()
        print("\n✅ Duraciones actualizadas exitosamente!")
        
        # Verificar cambios
        print("\nDuraciones actuales:")
        deportes = Deporte.query.all()
        for deporte in deportes:
            print(f"  - {deporte.nombre}: {deporte.duracion_minutos} minutos")

if __name__ == '__main__':
    update_duraciones()
