-- Mejora el rendimiento de los reportes por sucursal, fechas y detalle de ventas.
-- Ejecutar una vez en la base de datos de POS Olimpo.

CREATE INDEX IF NOT EXISTS ventas_reporte_sucursal_fecha_idx
  ON public.ventas (id_sucursal, fecha_venta)
  WHERE estado = 'Completada';

CREATE INDEX IF NOT EXISTS detalle_ventas_reporte_venta_idx
  ON public.detalle_ventas (id_venta);
