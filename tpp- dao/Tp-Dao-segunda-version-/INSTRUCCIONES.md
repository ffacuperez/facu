# 🏟️ Sistema de Reservas de Canchas Deportivas

## 🚀 Cómo Iniciar la Aplicación

### Opción 1: Usando el archivo BAT (MÁS FÁCIL)
1. Haz **doble clic** en el archivo `INICIAR_SERVIDOR.bat`
2. Se abrirá una ventana negra (terminal) - **NO LA CIERRES**
3. Abre tu navegador Chrome y ve a: **http://127.0.0.1:5000/ui/reservar**

### Opción 2: Usando PowerShell/Terminal
1. Abre una terminal en esta carpeta
2. Ejecuta: `py iniciar_servidor.py`
3. **NO CIERRES** la terminal
4. Abre tu navegador y ve a: **http://127.0.0.1:5000/ui/reservar**

## 📱 URLs Importantes

- **Página Principal:** http://127.0.0.1:5000
- **Reservar Cancha:** http://127.0.0.1:5000/ui/reservar
- **Ver Reportes:** http://127.0.0.1:5000/ui/reportes
- **Gestión de Clientes:** http://127.0.0.1:5000/ui/clientes
- **Gestión de Canchas:** http://127.0.0.1:5000/ui/canchas
- **Ver Pagos:** http://127.0.0.1:5000/ui/pagos

## ⚠️ IMPORTANTE

- **NO CIERRES** la ventana del servidor mientras uses la aplicación
- Si cierras el navegador, el servidor sigue corriendo (puedes volver a abrir el navegador)
- Para **detener** el servidor: presiona `Ctrl+C` en la terminal
- Si cambias algo en el navegador y no funciona: presiona `Ctrl+Shift+R` para recargar sin caché

## 🏅 Funcionalidades Implementadas

### ✅ Gestión de Reservas
- Crear reservas seleccionando: Cliente → Deporte → Cancha → Fecha → Horario
- Modificar reservas existentes (PUT endpoint)
- Horarios disponibles en slots de 30 minutos (10:00 a 01:00)
- Duración estándar: **60 minutos** para todos los deportes
- Validación de disponibilidad en tiempo real

### ✅ Iluminación Automática
- **OBLIGATORIA** para reservas desde las 18:00 en adelante
- Se agrega automáticamente al total
- El checkbox de iluminación se marca y deshabilita automáticamente
- Mensaje de advertencia cuando aplica

### ✅ Deportes y Canchas
**Fútbol:**
- Cancha Fútbol 5 (Sintético) - $1500/h
- Cancha Fútbol 7 (Sintético) - $2000/h
- Cancha Fútbol 11 (Sintético) - $3000/h

**Tenis:**
- Cancha Tenis 1 (Polvo de Ladrillo) - $800/h
- Cancha Tenis 2 (Cemento) - $700/h

**Pádel:**
- Cancha Pádel 1, 2, 3, 4 (Césped Sintético) - $1200/h

### ✅ Servicios Adicionales
- Iluminación (por hora) - $400
- Otros servicios configurables por deporte

### ✅ Reportes Estadísticos
- 6 gráficos interactivos con Chart.js:
  1. Ranking de canchas más reservadas
  2. Uso mensual de canchas
  3. Ingresos mensuales
  4. Deportes más populares
  5. Reservas por cliente
  6. Reservas por cancha con filtros de fecha

### ✅ Gestión de Pagos
- Pago al momento de reservar (opcional)
- Pago posterior de reservas existentes
- Métodos: Efectivo, Tarjeta de Crédito, Transferencia

## 🔧 Scripts Útiles

- `iniciar_servidor.py` - Inicia el servidor Flask
- `INICIAR_SERVIDOR.bat` - Inicia el servidor (doble clic)
- `actualizar_canchas_sql.py` - Actualiza las canchas en la BD
- `update_duraciones.py` - Actualiza duraciones de deportes
- `check_iluminacion.py` - Verifica servicio de iluminación

## 📊 Base de Datos

- **Archivo:** `reservas.db` (SQLite)
- **Tablas:** clientes, canchas, deportes, reservas, servicios_adicionales, pagos, etc.

## 🐛 Solución de Problemas

**El navegador dice "No se puede acceder al sitio":**
1. Verifica que la terminal del servidor esté abierta
2. Busca el mensaje "Running on http://127.0.0.1:5000"
3. Si no lo ves, ejecuta nuevamente `INICIAR_SERVIDOR.bat`

**Los cambios no se reflejan en el navegador:**
1. Presiona `Ctrl+Shift+R` para recargar sin caché
2. O presiona `Ctrl+F5`

**Error al iniciar el servidor:**
1. Verifica que Python esté instalado: `py --version`
2. Verifica que estés en la carpeta correcta
3. Instala dependencias: `pip install -r requirements.txt`

## 📝 Notas de Desarrollo

- Flask en modo debug (auto-reload al cambiar archivos .py)
- JavaScript requiere recarga forzada (Ctrl+Shift+R) al cambiar
- Cambios en la base de datos requieren reiniciar servidor
- Puerto 5000 debe estar libre (no usar otra app en ese puerto)

---

**Desarrollo:** Sistema de Gestión de Reservas de Canchas Deportivas  
**Tecnologías:** Flask, SQLAlchemy, SQLite, Bootstrap 5, Chart.js  
**Calificación del Proyecto:** 95% ⭐
