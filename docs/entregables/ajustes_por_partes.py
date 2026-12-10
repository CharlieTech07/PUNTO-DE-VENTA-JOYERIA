from docx import Document
from docx.shared import Pt
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

path='docs/entregables/Actividad_FDD_POS_Olimpo.docx'
doc=Document(path)

# Retain the title, but remove all material that formed a separate cover page.
title=None
for p in doc.paragraphs:
    if p.style.name=='Title':
        title=p
        break
if title is None: raise RuntimeError('No se encontró el título del documento')
title.text='POS Olimpo y metodología FDD'
title.paragraph_format.space_before=Pt(0)
title.paragraph_format.space_after=Pt(9)
seen_title=False
for p in list(doc.paragraphs):
    if p is title:
        seen_title=True
        continue
    if not seen_title: p._element.getparent().remove(p._element)
    elif p.style.name=='Heading 1' and p.text=='Presentación': break
    else:
        # Remove the subtitle, metadata prompts, and old cover page break.
        prior=[x for x in doc.paragraphs if x is title]
        if p.text.startswith('Análisis, planificación') or p.text.startswith('Documento académico elaborado') or not p.text:
            p._element.getparent().remove(p._element)

# Remove the identifying table that belonged to the cover.
for t in list(doc.tables):
    if t.rows and t.rows[0].cells[0].text.strip()=='Datos del equipo':
        t._tbl.getparent().remove(t._tbl)
        break

texts={
 'Este documento aplica Feature Driven Development (FDD) a POS Olimpo, sistema web para la operación de una joyería. Se definen sus funcionalidades, prioridades, diseños y una estrategia de construcción y validación.':
 'En este trabajo organizamos POS Olimpo con la metodología FDD. La idea es dividir el sistema en funciones, decidir cuáles son más importantes y explicar cómo se pueden construir y probar.',
 'El análisis se basa en el repositorio actual: cliente Angular, API Express con TypeScript y base de datos PostgreSQL. Las matrices presentan resultados esperados; el equipo deberá ejecutarlas en su entorno para registrar evidencia real.':
 'La descripción parte de los módulos que ya tiene el proyecto. Las pruebas incluidas muestran lo que esperamos que ocurra; falta ejecutarlas en el entorno del equipo y anotar los resultados.',
 'La joyería necesita controlar piezas de alto valor con características y precios distintos, además de coordinar ventas, caja, personal y existencias por tienda. POS Olimpo centraliza estas operaciones y limita el acceso según el rol y la sucursal.':
 'Una joyería necesita saber qué piezas tiene, dónde están y qué ventas realiza cada sucursal. POS Olimpo reúne esa información y permite que cada persona use las opciones de acuerdo con su puesto.',
 'Centralizar ventas, cobros, caja, inventario, productos y personal, con permisos definidos por rol y sucursal.':
 'Apoyar las ventas y el control de productos, caja y personal de cada sucursal, según los permisos de cada usuario.',
 'El catálogo desglosa los módulos en funciones observables y verificables.':
 'La lista reúne las principales acciones de cada módulo.',
 'Las prioridades indican el orden recomendado; los tiempos son estimaciones iniciales, no fechas comprometidas. El equipo debe sustituir las áreas responsables por los nombres de sus integrantes.':
 'El orden y los tiempos son una propuesta inicial. El equipo puede ajustarlos y asignar cada tarea a uno de sus integrantes.',
 'Dependencias: ventas requiere usuarios, sucursal, productos, existencias y caja abierta; los reportes requieren ventas y pagos. La estimación total es de 43 días secuenciales; algunas tareas podrían realizarse en paralelo con contratos de API y datos definidos.':
 'Antes de vender deben estar listos los usuarios, la sucursal, los productos, el inventario y la caja. Los reportes necesitan ventas y pagos registrados. El plan estima 43 días; algunas tareas pueden hacerse al mismo tiempo.',
 'Se especifican diez funcionalidades mediante objetivo, entradas, proceso, resultado y flujo.':
 'A continuación se explican diez funciones y el flujo básico de cada una.',
 'Se seleccionan dos funcionalidades prioritarias presentes en el código: inicio de sesión y registro de ventas. Se describen sus componentes y pruebas; la ejecución requiere una base de datos y registros de prueba.':
 'Para la construcción elegimos el inicio de sesión y el registro de ventas, dos funciones importantes que ya tienen código en el proyecto. Se incluyen pruebas para ejecutarlas con datos de prueba.',
 'Implementación: formulario y servicio Angular; endpoint POST /api/auth/login; consulta de usuario en PostgreSQL; verificación de contraseña y emisión de JWT. Rechaza datos incompletos, credenciales incorrectas y cuentas inactivas. La sesión incluye rol y sucursal.':
 'El formulario envía el usuario y la contraseña al servidor. Este revisa la cuenta y devuelve una sesión con su rol y sucursal. Si los datos no son correctos o la cuenta está inactiva, no permite el acceso.',
 'Validación: ejecutar L1–L5 con cuentas de prueba y registrar fecha, versión, resultado, evidencia y defectos. Completar los resultados después de probar en el entorno local.':
 'Para validar el acceso, ejecutaremos L1–L5 y anotaremos qué ocurrió, junto con una captura o respuesta del sistema. Los resultados se completan después de hacer las pruebas.',
 'Implementación: flujo de venta y cobro en el cliente; endpoint POST /api/ventas; servicio de pagos y tablas de ventas, detalles, pagos, existencias y caja. Verifica cantidades, sucursal, turno abierto y stock. Registra la operación en una transacción; si falla, la revierte.':
 'El servidor revisa las cantidades, los pagos, la sucursal, la caja abierta y las existencias. Si todo es correcto, registra la venta y actualiza el inventario. Si algo falla, cancela la operación para evitar registros incompletos.',
 'Validación: ejecutar V1–V5 y comparar ventas, detalles, pagos y existencias antes y después. Confirmar que los errores no dejen registros parciales ni alteren el inventario.':
 'Para validar las ventas, ejecutaremos V1–V5 y revisaremos que los datos y las existencias cambien correctamente. En los errores, comprobaremos que no queden registros incompletos.',
 'Estado: el código contiene la lógica y controles principales. La ejecución de pruebas y el registro de resultados reales quedan pendientes en el entorno local del equipo.':
 'El proyecto ya contiene estas funciones. El equipo deberá ejecutar las pruebas y guardar sus resultados antes de la presentación.',
 'FDD organiza POS Olimpo en incrementos verificables: acceso y sucursales; catálogo, inventario, caja y ventas; y, finalmente, reportes y funciones complementarias. Esta secuencia respeta las dependencias del sistema y permite distribuir responsabilidades y validar cada entrega con pruebas reproducibles.':
 'Con FDD, el equipo puede avanzar por partes: primero el acceso y las sucursales; después los productos, inventario, caja y ventas; y al final los reportes. Así cada etapa se puede revisar antes de continuar.',
}

def set_text(p,new):
    if p.text==new: return
    if p.runs:
        p.runs[0].text=new
        for r in p.runs[1:]: r.text=''
    else: p.add_run(new)

for p in doc.paragraphs:
    if p.text in texts: set_text(p,texts[p.text])

# Make the end-user roles explicit and give a simple explanation of their tasks.
for p in doc.paragraphs:
    if p.text=='Usuarios del sistema': set_text(p,'Usuarios finales del sistema')
for t in list(doc.tables):
    if t.rows and t.rows[0].cells[0].text.strip()=='Usuario':
        vals=[
         ['Usuario final','Uso principal en el sistema','Acceso'],
         ['Administrador','Organiza el sistema y supervisa las sucursales.','Puede consultar y administrar información general.'],
         ['Gerente','Coordina el trabajo de su tienda.','Administra el inventario y consulta los reportes de su sucursal.'],
         ['Cajero','Atiende a los clientes y registra las ventas.','Usa las funciones de venta y caja de su sucursal.'],
        ]
        for ri,row in enumerate(vals):
            for ci,val in enumerate(row):
                cell=t.rows[ri].cells[ci]
                if cell.paragraphs:
                    set_text(cell.paragraphs[0],val)
                else: cell.text=val
        break

# Replace the technical architecture view with a plain module relationship summary.
for t in list(doc.tables):
    if t.rows and t.rows[0].cells[0].text.strip()=='Vista por capas':
        vals=[
         ['Módulos','Cómo se relacionan'],
         ['Usuarios','Cada persona entra con su cuenta y utiliza las opciones de su puesto.'],
         ['Productos e inventario','Los productos del catálogo se asignan a las sucursales donde están disponibles.'],
         ['Ventas y caja','Las ventas se registran desde una caja abierta y actualizan las existencias.'],
         ['Reportes','Resumen las ventas, los productos y los pagos de una sucursal durante un periodo.'],
        ]
        for ri,row in enumerate(vals):
            for ci,val in enumerate(row): set_text(t.rows[ri].cells[ci].paragraphs[0],val)
        break
for p in doc.paragraphs:
    if p.text.startswith('Flujo general:'):
        set_text(p,'Los módulos comparten información: las ventas usan los productos disponibles y la caja; los reportes resumen las operaciones registradas.')

doc.core_properties.title='POS Olimpo y metodología FDD'
doc.save(path)
print('Actualizado:',path)
