"""
Script para iniciar el servidor Flask de forma robusta
Mantiene el servidor corriendo y muestra información útil
"""
import os
import sys

# Cambiar al directorio del script
os.chdir(os.path.dirname(os.path.abspath(__file__)))

print("="*60)
print("SERVIDOR FLASK - SISTEMA DE RESERVAS")
print("="*60)
print(f"\n📍 Directorio de trabajo: {os.getcwd()}")
print(f"📂 Base de datos: {os.path.join(os.getcwd(), 'reservas.db')}")
print(f"\n🌐 URL del servidor: http://127.0.0.1:5000")
print(f"📄 Página de reservas: http://127.0.0.1:5000/ui/reservar")
print(f"📊 Reportes: http://127.0.0.1:5000/ui/reportes")
print("\n" + "="*60)
print("💡 INSTRUCCIONES:")
print("   1. Copia y pega en tu navegador: http://127.0.0.1:5000/ui/reservar")
print("   2. Para detener el servidor: presiona Ctrl+C en esta terminal")
print("   3. NO cierres esta ventana mientras uses la aplicación")
print("="*60 + "\n")

# Importar y ejecutar la app
try:
    from app import create_app
    app = create_app()
    
    print("✅ Aplicación creada exitosamente\n")
    print("🚀 Iniciando servidor...\n")
    
    # Ejecutar con configuración específica
    app.run(
        host='127.0.0.1',
        port=5000,
        debug=True,
        use_reloader=True,
        threaded=True
    )
    
except KeyboardInterrupt:
    print("\n\n⏹️  Servidor detenido por el usuario")
    sys.exit(0)
except Exception as e:
    print(f"\n❌ Error al iniciar el servidor: {e}")
    import traceback
    traceback.print_exc()
    input("\nPresiona Enter para salir...")
    sys.exit(1)
