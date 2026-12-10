import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TimeoutError } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { LanguageService } from '../../services/lenguage.service';
import { ReportesService, RespuestaReporte } from '../../services/reportes.service';
import { Sucursal, SucursalesService } from '../../services/sucursales.services';
import { TranslatePipe } from '../../services/translate.pipe';

type PeriodoRapido = 'dia' | 'semana' | 'mes' | 'anio' | 'personalizado';

@Component({
  selector: 'app-reportes',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslatePipe],
  templateUrl: './reportes.html',
  styleUrl: './reportes.css'
})
export class ReportesComponent implements OnInit, OnDestroy {
  private readonly auth = inject(AuthService);
  readonly languageService = inject(LanguageService);
  private readonly reportes = inject(ReportesService);
  private readonly sucursalesService = inject(SucursalesService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);

  readonly usuario = this.auth.obtenerUsuario();
  readonly esAdministrador = this.usuario?.rol === 'Administrador';
  periodoSeleccionado: PeriodoRapido = 'mes';
  sucursales: Sucursal[] = [];
  idSucursal = this.usuario?.id_sucursal ?? 0;
  fechaInicio = '';
  fechaFin = '';
  readonly fechaMaxima = this.fechaActualMexico();
  cargando = false;
  previsualizando = false;
  cargandoVisorPdf = false;
  cargandoSucursales = false;
  error = '';
  respuesta: RespuestaReporte | null = null;
  estadoEnvio: 'inactivo' | 'generando' | 'enviado' = 'inactivo';
  mensajeEnvio = '';
  vistaPreviaPdf: SafeResourceUrl | null = null;
  private urlPdfTemporal: string | null = null;

  ngOnInit(): void {
    this.seleccionarPeriodo('mes');
    if (this.esAdministrador) this.cargarSucursales();
  }

  seleccionarPeriodo(periodo: Exclude<PeriodoRapido, 'personalizado'>): void {
    this.limpiarVistaPrevia();
    const [anioHoy, mesHoy, diaHoy] = this.fechaMaxima.split('-').map(Number);
    const fechaActual = new Date(anioHoy, mesHoy - 1, diaHoy);
    const hoy = fechaActual;
    let inicio: Date;
    let fin: Date;
    if (periodo === 'dia') {
      inicio = fin = fechaActual;
    } else if (periodo === 'semana') {
      inicio = new Date(fechaActual);
      const diasDesdeLunes = (inicio.getDay() + 6) % 7;
      inicio.setDate(inicio.getDate() - diasDesdeLunes);
      fin = fechaActual;
    } else if (periodo === 'anio') {
      inicio = new Date(hoy.getFullYear(), 0, 1);
      fin = fechaActual;
    } else {
      inicio = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
      fin = fechaActual;
    }
    this.periodoSeleccionado = periodo;
    this.fechaInicio = this.fechaIso(inicio);
    this.fechaFin = this.fechaIso(fin);
  }

  rangoEditado(): void {
    this.periodoSeleccionado = 'personalizado';
    this.limpiarVistaPrevia();
  }

  ngOnDestroy(): void {
    this.liberarUrlPdf();
  }

  private liberarUrlPdf(): void {
    if (this.urlPdfTemporal) URL.revokeObjectURL(this.urlPdfTemporal);
    this.urlPdfTemporal = null;
    this.vistaPreviaPdf = null;
    this.cargandoVisorPdf = false;
  }

  pdfCargado(): void {
    this.cargandoVisorPdf = false;
  }

  limpiarVistaPrevia(): void {
    this.liberarUrlPdf();
  }

  previsualizar(): void {
    this.error = '';
    if (this.cargando || this.previsualizando) return;
    if (!this.fechaInicio || !this.fechaFin || this.fechaInicio > this.fechaFin) {
      this.error = this.languageService.t('Selecciona un rango de fechas válido.');
      return;
    }
    if (this.fechaFin > this.fechaMaxima) {
      this.error = this.languageService.t('La fecha final no puede ser posterior a hoy.');
      return;
    }
    if (!Number.isSafeInteger(Number(this.idSucursal)) || Number(this.idSucursal) <= 0) {
      this.error = this.languageService.t('Selecciona una sucursal.');
      return;
    }

    this.previsualizando = true;
    this.reportes.previsualizar({
      id_sucursal: Number(this.idSucursal), fecha_inicio: this.fechaInicio, fecha_fin: this.fechaFin,
      idioma: this.languageService.lang
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: blob => {
        this.liberarUrlPdf();
        this.urlPdfTemporal = URL.createObjectURL(blob);
        this.vistaPreviaPdf = this.sanitizer.bypassSecurityTrustResourceUrl(this.urlPdfTemporal);
        this.cargandoVisorPdf = true;
        this.previsualizando = false;
      },
      error: async err => {
        if (err instanceof TimeoutError) {
          this.error = this.languageService.t('La vista previa tardó demasiado. Prueba con un rango de fechas más corto e inténtalo de nuevo.');
        } else {
          let mensaje = err.error?.error;
          if (err.error instanceof Blob) {
            try {
              mensaje = JSON.parse(await err.error.text()).error;
            } catch {
              mensaje = '';
            }
          }
          this.error = this.languageService.t(mensaje || 'No se pudo generar la vista previa del reporte.');
        }
        this.previsualizando = false;
      }
    });
  }

  private fechaIso(fecha: Date): string {
    const anio = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    return `${anio}-${mes}-${dia}`;
  }

  private fechaActualMexico(): string {
    const partes = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const valores = Object.fromEntries(partes.map(parte => [parte.type, parte.value]));
    return `${valores['year']}-${valores['month']}-${valores['day']}`;
  }

  private cargarSucursales(): void {
    this.cargandoSucursales = true;
    this.sucursalesService.getSucursales().subscribe({
      next: sucursales => {
        this.sucursales = sucursales.filter(s => s.activa !== false);
        if (!this.idSucursal && this.sucursales.length) this.idSucursal = this.sucursales[0].id;
        this.cargandoSucursales = false;
      },
      error: () => {
        this.error = this.languageService.t('No se pudo cargar la lista de sucursales.');
        this.cargandoSucursales = false;
      }
    });
  }

  generar(): void {
    if (this.cargando || this.previsualizando) return;
    this.error = '';
    this.respuesta = null;
    this.mensajeEnvio = '';
    if (!this.fechaInicio || !this.fechaFin || this.fechaInicio > this.fechaFin) {
      this.error = this.languageService.t('Selecciona un rango de fechas válido.');
      return;
    }
    if (this.fechaFin > this.fechaMaxima) {
      this.error = this.languageService.t('La fecha final no puede ser posterior a hoy.');
      return;
    }
    if (!Number.isSafeInteger(Number(this.idSucursal)) || Number(this.idSucursal) <= 0) {
      this.error = this.languageService.t('Selecciona una sucursal.');
      return;
    }

    this.cargando = true;
    this.estadoEnvio = 'generando';
    this.reportes.generar({
      id_sucursal: Number(this.idSucursal), fecha_inicio: this.fechaInicio, fecha_fin: this.fechaFin,
      idioma: this.languageService.lang
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: respuesta => {
        this.respuesta = respuesta;
        this.estadoEnvio = 'enviado';
        this.mensajeEnvio = respuesta.mensaje;
        this.cargando = false;
      },
      error: err => {
        this.error = this.languageService.t(err.error?.error || 'No se pudo generar el reporte.');
        this.estadoEnvio = 'inactivo';
        this.cargando = false;
      }
    });
  }
}
