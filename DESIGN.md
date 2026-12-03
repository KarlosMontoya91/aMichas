# Equilibra — Design System Specification (`DESIGN.md`)

> Sistema visual neo-editorial y táctil inspirado en interfaces modernas gamificadas: cabecera negra horizontal con pestaña activa integrada, tarjetas blancas con trazo fino de tinta (`1.5px`), acentos orgánicos en lima ácido (`#DCF84B`), tarjetas destacadas en degradado violeta (`#6E65F6`), barras de progreso a rayas diagonales en menta (`#2CE0B8`) y controles de formulario completamente personalizados.

---

## 1. Principios de Diseño

1. **Cero pérdida funcional**: Todo cambio es estrictamente visual y de experiencia de controles; las 5 vistas (`Resumen`, `Movimientos`, `Presupuesto`, `Análisis`, `Ajustes`), cálculos en centavos, divisiones, recurrentes, gráficas, exportación CSV/JSON y modo oscuro se mantienen íntegros.
2. **Contraste táctil limpio**: Superficies blancas nítidas sobre lienzo lavanda suave (`#F2F1FA`), separadas por bordes precisos de tinta (`1.5px solid #121316`) y sombras sólidas sutiles (`0 2px 0` / `3px 3px 0`) en interacciones.
3. **Jerarquía por bloques y color intencional**:
   - **Negro tinta (`#121316`)**: Barra de navegación superior, botones primarios tipo píldora y trazos estructurales.
   - **Lima ácido (`#DCF84B`)**: Acentos orgánicos en esquinas de tarjetas, insignias circulares interactivas, estados activos/seleccionados y anillos de enfoque.
   - **Violeta eléctrico (`#6E65F6 → #8A80FF`)**: Tarjeta protagonista de balance/liquidación y elementos destacados.
   - **Menta a rayas (`#2CE0B8`)**: Barras de progreso con patrón diagonal encapsuladas en riel con borde de tinta.
   - **Pasteles suaves (`#FFF4D6`, `#ECEBFF`, `#E2FAF2`, `#F4FBC6`)**: Tarjetas KPI compactas en la fila superior.
4. **Controles no genéricos**: Ningún `<input>`, `<select>`, `<checkbox>` o `<input type="date">` conserva la apariencia estándar del navegador; todos comparten el borde de `1.5px`, radios consistentes, iconos vectoriales y menú desplegable personalizado con resaltado lima ácido.

---

## 2. Tokens de Color

### Modo Claro (Predeterminado)
| Token | Valor | Uso |
|---|---|---|
| `--bg-outer` | `#F2F1FA` | Fondo exterior de la aplicación |
| `--bg-canvas` | `#FFFFFF` | Lienzo principal debajo de la barra superior |
| `--bg-surface` | `#FFFFFF` | Tarjetas y paneles |
| `--bg-surface-2` | `#F6F6FB` | Fondos secundarios y chips neutros |
| `--bg-topbar` | `#121316` | Barra superior de navegación negra |
| `--ink` | `#121316` | Texto principal, bordes estructurales y botones primarios |
| `--text-secondary` | `#555966` | Subtítulos y metadatos |
| `--text-muted` | `#848999` | Etiquetas discretas y placeholders |
| `--border-ink` | `#16181D` | Borde característico `1.5px` de tarjetas y controles |
| `--border-soft` | `#E4E5EE` | Divisores internos sutiles |
| `--volt` | `#DCF84B` | Lima ácido de acento, blobs orgánicos, focus y badges |
| `--volt-strong` | `#CBEB2E` | Hover sobre elementos lima |
| `--violet-1` | `#6E65F6` | Inicio degradado tarjeta destacada |
| `--violet-2` | `#8F84FF` | Fin degradado tarjeta destacada |
| `--mint` | `#2CE0B8` | Progreso saludable / ingresos |
| `--mint-dark` | `#12B893` | Texto ingresos sobre blanco |
| `--amber` | `#FBBF24` | Alerta presupuesto (75%–99%) |
| `--coral` | `#F45B69` | Gastos / presupuesto excedido (≥ 100%) |
| `--pastel-cream` | `#FFF4D6` | KPI Ingresos |
| `--pastel-lavender` | `#ECEBFF` | KPI Gastos |
| `--pastel-mint` | `#E3FAF3` | KPI Ahorro |
| `--pastel-volt` | `#F4FCC4` | KPI Movimientos |

### Modo Oscuro (`[data-theme="dark"]`)
| Token | Valor | Uso |
|---|---|---|
| `--bg-outer` | `#0B0C10` | Fondo exterior oscuro |
| `--bg-canvas` | `#14161D` | Lienzo principal |
| `--bg-surface` | `#1B1E28` | Tarjetas |
| `--bg-surface-2` | `#232735` | Superficies secundarias e inputs |
| `--bg-topbar` | `#0A0B0E` | Barra superior |
| `--ink` | `#F5F6FA` | Texto principal |
| `--border-ink` | `#343A4D` | Trazos estructurales `1.5px` |
| `--volt` | `#DCF84B` | Se mantiene como acento firma de alto contraste |

---

## 3. Tipografía y Espaciado

- **Fuente**: `'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` (degradación limpia offline sin bloqueos).
- **Números tabulares**: `font-variant-numeric: tabular-nums` obligatorio en montos, porcentajes y fechas.
- **Escala**:
  - Saludo / Hero Title: `26px–30px`, peso `800`, `letter-spacing: -0.03em`.
  - Monto protagonista: `24px–28px`, peso `800`.
  - Títulos de sección/tarjeta: `16px–17px`, peso `750`.
  - Cuerpo: `14px–15px`, peso `450–600`.
  - Etiquetas / Badges: `11.5px–12.5px`, peso `700`.
- **Radios**:
  - Contenedor principal: `26px` (en escritorio).
  - Tarjetas: `18px–20px`.
  - Inputs / Selects: `12px`.
  - Botones primarios, tabs y tags: `999px` (píldora completa).

---

## 4. Arquitectura de Layout (Responsivo a Pantalla Completa)

### Escritorio (`≥ 1024px`)
- **Ancho completo (`100%` del viewport)** sin marco exterior limitante.
- **Menú lateral vertical negro (`#121316`) abierto por defecto (`254px`)** con botón hamburguesa (`☰`) para contraerlo a un riel compacto de iconos (`78px`) con estado persistido en `localStorage`:
  - Cabecera lateral: logotipo + wordmark `equilibra` + nombre del hogar + botón hamburguesa.
  - Navegación vertical con pestaña activa en cápsula carbón (`#282B34`), icono en lima ácido (`#DCF84B`) y muesca blanca lateral integrada al lienzo principal.
  - Pie lateral: botón `+ Nuevo movimiento` en lima ácido `#DCF84B` y botón de instalación PWA cuando esté disponible.
- **Área principal fluida** con barra superior limpia (`border-bottom: 1.5px solid var(--border-ink)`), botón hamburguesa, selector de mes, acciones rápidas y botón `+ Registrar`.

### Tablet (`768px – 1023px`)
- **Ancho completo responsivo** con barra superior fija (hamburguesa `☰`, marca `equilibra`, selector de mes, acciones rápidas y `+ Registrar`).
- El menú lateral negro se desliza como **drawer lateral** sobre un fondo translúcido al presionar el botón hamburguesa (`☰`) y se cierra automáticamente al elegir una sección o presionar `Esc`.

### Móvil / PWA (`< 768px`)
- Experiencia tipo app nativa: cabecera superior negra compacta + lienzo blanco con esquinas superiores redondeadas (`22px`) + **barra de navegación inferior negra (`bottom-nav`)** con icono activo en `#DCF84B` + botón flotante `+` en lima ácido con borde de tinta.

---

## 5. Componentes Característicos

### 5.1 Fila de Saludo + 4 KPIs Pastel (Vista `Resumen`)
- Izquierda: Saludo dinámico (`"Hola, Nuestro Hogar!"`) y línea de progreso del mes (`"Presupuesto al X% del mes ⚡"`).
- Derecha: 4 tarjetas compactas horizontales con borde `1.5px solid var(--border-ink)` y un acento circular/onda pastel en la esquina derecha (Crema, Lavanda, Menta, Lima).

### 5.2 Tarjetas de Contenido con Acento Lima
- Tarjetas blancas con `border: 1.5px solid var(--border-ink)`, `border-radius: 20px`.
- En tarjetas destacadas (como Presupuesto o Tarjetas de acción), detalle decorativo orgánico en `--volt` (`#DCF84B`) en una esquina + botón circular de icono en lima ácido y botón principal tipo píldora negra (`#121316`).

### 5.3 Tarjeta Protagonista de Balance (Degradado Violeta)
- Degradado `linear-gradient(135deg, #6E65F6 0%, #8E84FF 65%, #655CE8 100%)` con borde `1.5px solid #121316` y brillo radial sutil.
- Selector de alcance (`Este mes` / `Acumulado`) en píldora translúcida.
- Fila de liquidación con botón píldora blanco de alto contraste (`Liquidar saldo`) o estado `"¡Cuentas equilibradas!"`.

### 5.4 Barras de Progreso a Rayas Diagonales
- Riel de altura `12px`, `border-radius: 999px`, `border: 1.5px solid var(--border-ink)`, fondo `#ECEEF5`.
- Relleno con rayas diagonales CSS:
  ```css
  background-image: repeating-linear-gradient(
    -45deg,
    var(--bar-color),
    var(--bar-color) 5px,
    color-mix(in srgb, var(--bar-color) 72%, #ffffff) 5px,
    color-mix(in srgb, var(--bar-color) 72%, #ffffff) 9px
  );
  ```
- Colores semánticos: Menta `#2CE0B8` (`< 75%`), Ámbar `#FBBF24` (`75–99%`), Coral `#F45B69` (`≥ 100%`).

### 5.5 Controles de Formulario Personalizados (Inputs, Selects, Checkboxes)
- **Inputs (`text`, `number`, `search`, `date`)**:
  - Fondo blanco (`--bg-surface`), borde `1.5px solid var(--border-ink)`, radio `12px`, altura `42px`.
  - Estado `:focus`: sombra sólida desplazamiento `0 3px 0 var(--border-ink)` + anillo exterior `0 0 0 3px var(--volt)`.
  - Spinners numéricos nativos ocultos; icono de búsqueda/calendario limpio.
- **Select personalizado (`Equilibra.Controls`)**:
  - Mejora progresiva automática sobre todos los `<select>` nativos (filtros, modales y ajustes).
  - Botón disparador con borde `1.5px solid var(--border-ink)`, radio `12px`, etiqueta limpia y chevron circular/vectorial que rota al abrir.
  - Popover flotante con borde `1.5px solid var(--border-ink)`, sombra sólida `4px 4px 0 var(--border-ink)`, opciones redondeadas con hover suave y opción seleccionada resaltada en **lima ácido `#DCF84B`** con palomita `✓`.
  - Sincronización bidireccional total con el `<select>` subyacente (dispara evento `change` nativo y soporta teclado `↑`, `↓`, `Enter`, `Escape`).
- **Checkboxes**:
  - `appearance: none`, caja `20×20px`, radio `6px`, borde `1.5px solid var(--border-ink)`.
  - Al marcarse: relleno `#DCF84B` con check SVG negro `#121316`.

### 5.6 Modales
- Hoja con borde `2px solid var(--border-ink)`, radio `24px`, sombra sólida pronunciada (`0 18px 40px rgba(18,19,22,0.22)`).
- Cabecera limpia con botón cerrar circular con borde de tinta; botones de acción en píldora negra (`Registrar` / `Guardar`) y píldora blanca bordeada (`Cancelar`).
