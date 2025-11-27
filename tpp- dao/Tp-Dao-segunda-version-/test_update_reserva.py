"""
Script de prueba para verificar la funcionalidad de modificación de reservas.
"""
import requests
import json

BASE_URL = 'http://127.0.0.1:5000/api'

def test_update_reserva():
    """Prueba la actualización de una reserva existente."""
    
    print("=" * 60)
    print("TEST: Actualización de Reservas")
    print("=" * 60)
    
    # 1. Listar reservas existentes
    print("\n1. Obteniendo reservas existentes...")
    response = requests.get(f"{BASE_URL}/reservas/")
    if response.status_code == 200:
        reservas = response.json()
        print(f"   ✓ Se encontraron {len(reservas)} reservas")
        
        if len(reservas) > 0:
            reserva = reservas[0]
            id_reserva = reserva['id_reserva']
            print(f"   → Usando reserva ID: {id_reserva}")
            print(f"      Fecha actual: {reserva['fecha_reserva']}")
            print(f"      Horario actual: {reserva['hora_inicio']} - {reserva['hora_fin']}")
            print(f"      Precio actual: ${reserva['precio_total']}")
            
            # 2. Intentar modificar la reserva
            print(f"\n2. Modificando reserva {id_reserva}...")
            update_data = {
                "fecha_reserva": "2025-12-01",
                "hora_inicio": "14:00",
                "hora_fin": reserva['hora_fin'],  # Mantener hora fin original
                "usa_iluminacion": True
            }
            
            response = requests.put(
                f"{BASE_URL}/reservas/{id_reserva}",
                json=update_data,
                headers={'Content-Type': 'application/json'}
            )
            
            if response.status_code == 200:
                result = response.json()
                print(f"   ✓ Reserva actualizada exitosamente")
                print(f"      Nuevo precio total: ${result.get('precio_total', 'N/A')}")
                print(f"      Mensaje: {result.get('mensaje', '')}")
            else:
                print(f"   ✗ Error al actualizar: {response.status_code}")
                print(f"      {response.json()}")
            
            # 3. Verificar la actualización
            print(f"\n3. Verificando cambios...")
            response = requests.get(f"{BASE_URL}/reservas/{id_reserva}")
            if response.status_code == 200:
                reserva_actualizada = response.json()
                print(f"   ✓ Reserva recuperada")
                print(f"      Nueva fecha: {reserva_actualizada['fecha_reserva']}")
                print(f"      Nuevo horario: {reserva_actualizada['hora_inicio']} - {reserva_actualizada['hora_fin']}")
                print(f"      Iluminación: {reserva_actualizada['usa_iluminacion']}")
                print(f"      Precio: ${reserva_actualizada['precio_total']}")
        else:
            print("   ⚠ No hay reservas para probar. Ejecuta seed.py primero.")
    else:
        print(f"   ✗ Error al obtener reservas: {response.status_code}")
    
    print("\n" + "=" * 60)


def test_reportes_graficos():
    """Prueba los nuevos endpoints de reportes para gráficos."""
    
    print("=" * 60)
    print("TEST: Nuevos Reportes para Gráficos")
    print("=" * 60)
    
    # Test 1: Ingresos mensuales
    print("\n1. Obteniendo ingresos mensuales...")
    response = requests.get(f"{BASE_URL}/reportes/ingresos_mensuales?year=2025")
    if response.status_code == 200:
        data = response.json()
        print(f"   ✓ Datos recibidos: {len(data.get('ingresos_mensuales', []))} meses")
        for item in data.get('ingresos_mensuales', [])[:3]:
            print(f"      {item['month']}: ${item['ingresos']:.2f}")
    else:
        print(f"   ✗ Error: {response.status_code}")
    
    # Test 2: Deportes populares
    print("\n2. Obteniendo deportes populares...")
    response = requests.get(f"{BASE_URL}/reportes/deportes_populares")
    if response.status_code == 200:
        data = response.json()
        print(f"   ✓ Datos recibidos: {len(data.get('deportes', []))} deportes")
        for item in data.get('deportes', []):
            print(f"      {item['deporte']}: {item['count']} reservas")
    else:
        print(f"   ✗ Error: {response.status_code}")
    
    # Test 3: Ranking de canchas
    print("\n3. Obteniendo ranking de canchas...")
    response = requests.get(f"{BASE_URL}/reportes/ranking_canchas")
    if response.status_code == 200:
        data = response.json()
        print(f"   ✓ Datos recibidos: {len(data.get('ranking', []))} canchas")
        for item in data.get('ranking', [])[:3]:
            print(f"      {item['nombre']}: {item['reservas_count']} reservas")
    else:
        print(f"   ✗ Error: {response.status_code}")
    
    print("\n" + "=" * 60)


if __name__ == '__main__':
    try:
        print("\n🧪 Ejecutando pruebas de nuevas funcionalidades...\n")
        test_update_reserva()
        print()
        test_reportes_graficos()
        print("\n✅ Pruebas completadas\n")
    except requests.exceptions.ConnectionError:
        print("\n❌ Error: No se puede conectar al servidor.")
        print("   Asegúrate de que Flask esté ejecutándose en http://127.0.0.1:5000\n")
    except Exception as e:
        print(f"\n❌ Error inesperado: {e}\n")
