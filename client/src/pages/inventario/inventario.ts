import { Component, DestroyRef, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { InventarioService, InventarioItem } from '../../services/inventario_sucursal.service';
import { ProductosService } from '../../services/productos.service';
import { LanguageService } from '../../services/lenguage.service';
import { TranslatePipe } from '../../services/translate.pipe';
import { DeepLTranslationService } from '../../services/deepl-translation.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { ConfirmacionService } from '../../services/confirmacion.service';
import { ModalComponent } from '../../components/modal/modal';

@Component({
  selector: 'app-inventario',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslatePipe, ModalComponent],
  templateUrl: './inventario.html',
  styleUrls: ['./inventario.css']
})
export class InventarioComponent implements OnInit {
  private router = inject(Router);
  private inventarioService = inject(InventarioService);
  private productosService = inject(ProductosService);
  private authService = inject(AuthService);
  private toast = inject(ToastService);
  private confirmacion = inject(ConfirmacionService);
  private cd = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly deepL = inject(DeepLTranslationService);
  public readonly language = inject(LanguageService);
  private readonly translatedProductNames = new Map<string, string>();

  public listaInventario: (InventarioItem & { seleccionado?: boolean })[] = [];
  public catalogoProductos: any[] = [];
  public usuario = this.authService.obtenerUsuario();
  public cargando: boolean = true;
  public guardando: boolean = false;
  public seleccionarTodos: boolean = false;
  public inventarioEditandoId: number | null = null;
  public modalAbierto: boolean = false;

  public nuevoRegistro = {
    id_sucursal: (this.usuario?.id_sucursal ?? null) as number | null, // siempre la del gerente
    id_producto: null as number | null,
    stock: 0,
    stock_minimo: 1,
    ubicacion_vitrina: 'Vitrina Central - Charola 1'
  };

  ngOnInit(): void {
    this.language.lang$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(lang => {
        this.translatedProductNames.clear();
        if (lang === 'en') {
          this.translateProductNames();
        }
      });
    this.cargarDatos();
  }

  // Solo el Gerente puede agregar o modificar existencias, y únicamente en su sucursal
  public get esGerente(): boolean {
    return this.usuario?.rol === 'Gerente' && !!this.usuario?.id_sucursal;
  }

  public get tituloTabla(): string {
    return this.usuario?.rol === 'Administrador'
      ? 'Existencias en Red de Sucursales'
      : 'Existencias de tu sucursal';
  }

  public productName(name: string): string {
    return this.translatedProductNames.get(name) ?? name;
  }

  public get stockActualSeleccionado(): number | null {
    const productoId = Number(this.nuevoRegistro.id_producto);
    const item = this.listaInventario.find(inventario =>
      Number(inventario.id_sucursal) === Number(this.usuario?.id_sucursal) &&
      Number(inventario.id_producto) === productoId
    );
    return item ? Number(item.stock) : null;
  }

  public get stockTotalEstimado(): number {
    return (this.stockActualSeleccionado ?? 0) + (Number(this.nuevoRegistro.stock) || 0);
  }

  public volverAlDashboard(): void {
    this.router.navigate(['/dashboard'], { fragment: 'inventario' });
  }

  public cargarDatos(): void {
    this.cargando = true;
    this.seleccionarTodos = false;

    this.inventarioService.getInventario().subscribe({
      next: (datos) => {
        this.listaInventario = datos.map(item => ({
          ...item,
          id: Number(item.id),
          id_sucursal: Number(item.id_sucursal),
          id_producto: Number(item.id_producto),
          seleccionado: false
        }));
        this.cargando = false;
        this.translateProductNames();
        this.cd.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar inventario:', err);
        this.cargando = false;
        this.cd.detectChanges();
      }
    });

    this.productosService.getProductos().subscribe({
      next: (prods) => {
        this.catalogoProductos = prods.map(producto => ({
          ...producto,
          id: Number(producto.id),
          id_categoria: Number(producto.id_categoria)
        }));
        if (prods.length > 0 && this.nuevoRegistro.id_producto === null) {
          this.nuevoRegistro.id_producto = Number(prods[0].id);
        }
        this.translateProductNames();
        this.cd.detectChanges();
      },
      error: (err) => console.error('Error al cargar catálogo de productos:', err)
    });
  }

  private translateProductNames(): void {
    if (this.language.lang !== 'en') {
      return;
    }

    const names = [...new Set([
      ...this.catalogoProductos.map(product => product.nombre),
      ...this.listaInventario.map(item => item.nombre_producto)
    ].filter((name): name is string => typeof name === 'string' && !!name.trim()))];
    const pendingNames = names.filter(name => !this.translatedProductNames.has(name));
    if (pendingNames.length === 0) {
      return;
    }

    this.deepL.translateMany(pendingNames)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(translations => {
        if (this.language.lang !== 'en') {
          return;
        }

        pendingNames.forEach((name, index) => {
          this.translatedProductNames.set(name, translations[index] ?? name);
        });
        this.cd.markForCheck();
      });
  }

  public guardarStock(): void {
    if (!this.esGerente) {
      this.toast.mostrar('Solo el Gerente de la sucursal puede agregar productos al inventario.', 'aviso');
      return;
    }
    if (!this.nuevoRegistro.id_producto) {
      this.toast.mostrar('Debes seleccionar una sucursal y una joya válidas.', 'aviso');
      return;
    }

    this.guardando = true;
    const payload = {
      id_sucursal: Number(this.usuario?.id_sucursal), // el servidor igual la valida contra el token
      id_producto: Number(this.nuevoRegistro.id_producto),
      stock: Number(this.nuevoRegistro.stock),
      stock_minimo: Number(this.nuevoRegistro.stock_minimo),
      ubicacion_vitrina: this.nuevoRegistro.ubicacion_vitrina
    };

    this.inventarioService.asignarStock(payload).subscribe({
      next: () => {
        this.guardando = false;
        this.inventarioEditandoId = null;
        this.modalAbierto = false;
        this.toast.mostrar('Existencias guardadas correctamente.', 'ok');
        this.cargarDatos();
      },
      error: (err) => {
        this.guardando = false;
        console.error('Error del servidor:', err);
        const detalle = err.error?.error || 'No se pudieron guardar las existencias.';
        this.toast.mostrar(detalle, 'error', 4200);
        this.cd.detectChanges();
      }
    });
  }

  public abrirModalNuevo(): void {
    this.cancelarEdicionStock();
    this.modalAbierto = true;
  }

  public editarStock(item: InventarioItem): void {
    this.inventarioEditandoId = item.id;
    this.modalAbierto = true;
    this.nuevoRegistro = {
      id_sucursal: Number(item.id_sucursal),
      id_producto: Number(item.id_producto),
      // En este formulario se captura cuánto se agrega. Al abrir la edición,
      // se deja en cero para no volver a sumar las existencias actuales.
      stock: 0,
      stock_minimo: Number(item.stock_minimo),
      ubicacion_vitrina: item.ubicacion_vitrina ?? ''
    };
  }

  public cancelarEdicionStock(): void {
    this.inventarioEditandoId = null;
    this.modalAbierto = false;
    this.nuevoRegistro = {
      id_sucursal: this.usuario?.id_sucursal ?? null,
      id_producto: this.catalogoProductos[0] ? Number(this.catalogoProductos[0].id) : null,
      stock: 0,
      stock_minimo: 1,
      ubicacion_vitrina: 'Vitrina Central - Charola 1'
    };
  }

  public alternarSeleccionTodos(): void {
    this.listaInventario.forEach(item => item.seleccionado = this.seleccionarTodos);
  }

  public get itemsSeleccionados(): (InventarioItem & { seleccionado?: boolean })[] {
    return this.listaInventario.filter(item => item.seleccionado);
  }

  public async eliminarIndividual(id: number, pieza: string): Promise<void> {
    const confirmacion = this.language.t('¿Eliminar las existencias de "{item}" en esta tienda?')
      .replace('{item}', pieza);
    const aceptado = await this.confirmacion.pedir({
      titulo: 'Eliminar existencias',
      mensaje: confirmacion,
      textoConfirmar: 'Eliminar',
      peligroso: true
    });
    if (!aceptado) return;

    this.inventarioService.eliminarInventario(id).subscribe({
      next: () => {
        this.listaInventario = this.listaInventario.filter(item => item.id !== id);
        this.toast.mostrar('Registro eliminado del inventario.', 'ok');
        this.cd.detectChanges();
      },
      error: (err) => {
        console.error('Error al eliminar:', err);
        this.toast.mostrar('No se pudo eliminar el registro.', 'error');
      }
    });
  }

  public async eliminarSeleccionados(): Promise<void> {
    const ids = this.itemsSeleccionados.map(item => item.id);
    if (ids.length === 0) return;

    const confirmacion = this.language.t('¿Eliminar {count} registros seleccionados?')
      .replace('{count}', String(ids.length));
    const aceptado = await this.confirmacion.pedir({
      titulo: 'Eliminar registros seleccionados',
      mensaje: confirmacion,
      textoConfirmar: 'Eliminar',
      peligroso: true
    });
    if (!aceptado) return;

    this.inventarioService.eliminarVarios(ids).subscribe({
      next: () => {
        this.listaInventario = this.listaInventario.filter(item => !ids.includes(item.id));
        this.seleccionarTodos = false;
        this.cd.detectChanges();
        this.toast.mostrar(
          this.language.t('{count} registros eliminados correctamente.').replace('{count}', String(ids.length)),
          'ok'
        );
      },
      error: (err) => {
        console.error('Error al eliminar lote:', err);
        this.toast.mostrar('Error al procesar la eliminación múltiple.', 'error');
      }
    });
  }
}
