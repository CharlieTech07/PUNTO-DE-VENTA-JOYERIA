import { Component, DestroyRef, HostListener, signal, inject } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';
import { ConfirmacionService } from '../services/confirmacion.service';
import { ModalComponent } from './modal/modal';
import { MenuComponent } from './menu/menu';
import { TranslatePipe } from '../services/translate.pipe';

// Pantallas que se pueden ver sin sesión iniciada
const RUTAS_PUBLICAS = ['/login', '/privacidad', '/terminos', '/confirmar-lectura'];

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, ModalComponent, MenuComponent, TranslatePipe],
  template: `
    @if (mostrarMenu()) {
      <app-menu></app-menu>
    }
    <router-outlet></router-outlet>

    <app-modal
      [abierto]="!!confirmacion.actual()"
      [subtitulo]="'Confirmación'"
      [titulo]="confirmacion.actual()?.titulo || 'Confirmar acción'"
      (cerrar)="confirmacion.responder(false)">
      @if (confirmacion.actual(); as solicitud) {
        <p class="olimpo-confirmacion-mensaje">{{ solicitud.mensaje }}</p>
        <div class="olimpo-confirmacion-acciones">
          <button
            type="button"
            class="olimpo-confirmacion-btn olimpo-confirmacion-btn--cancelar"
            (click)="confirmacion.responder(false)">
            {{ (solicitud.textoCancelar || 'Cancelar') | translate }}
          </button>
          <button
            type="button"
            class="olimpo-confirmacion-btn"
            [class.olimpo-confirmacion-btn--peligro]="solicitud.peligroso"
            [class.olimpo-confirmacion-btn--primario]="!solicitud.peligroso"
            (click)="confirmacion.responder(true)">
            {{ (solicitud.textoConfirmar || 'Confirmar') | translate }}
          </button>
        </div>
      }
    </app-modal>

    @if (toast.mensajes().length > 0) {
      <div class="olimpo-toast-stack" aria-live="polite" aria-atomic="true">
        @for (mensaje of toast.mensajes(); track mensaje.id) {
          <div class="olimpo-toast" [class]="'olimpo-toast olimpo-toast--' + mensaje.tipo" role="status">
            <span>{{ mensaje.texto | translate }}</span>
            <button
              type="button"
              class="olimpo-toast__cerrar"
              [attr.aria-label]="'Cerrar' | translate"
              (click)="toast.cerrar(mensaje.id)">
              ×
            </button>
          </div>
        }
      </div>
    }
  `,
  styles: [':host { display: block; }']
})
export class AppComponent {
  private authService = inject(AuthService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  public readonly toast = inject(ToastService);
  public readonly confirmacion = inject(ConfirmacionService);
  public readonly mostrarMenu = signal(false);

  constructor() {
    this.actualizarVisibilidadMenu(this.router.url);
    this.router.events
      .pipe(
        filter((evento): evento is NavigationEnd => evento instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(evento => this.actualizarVisibilidadMenu(evento.urlAfterRedirects));
  }

  // Al usar "Atrás", el navegador puede mostrar la página tal como estaba (copia guardada),
  // sin pasar por los guards de las rutas. Aquí se vuelve a comprobar la sesión.
  @HostListener('window:pageshow', ['$event'])
  alMostrarPagina(evento: PageTransitionEvent): void {
    if (evento.persisted) this.verificarSesion();
  }

  @HostListener('window:popstate')
  alRetroceder(): void {
    setTimeout(() => this.verificarSesion());
  }

  @HostListener('document:visibilitychange')
  alVolverALaPestana(): void {
    if (document.visibilityState === 'visible') this.verificarSesion();
  }

  // Si se cierra la sesión en otra pestaña, esta también sale al login
  @HostListener('window:storage', ['$event'])
  alCambiarAlmacenamiento(evento: StorageEvent): void {
    if (evento.key === null || evento.key === 'olimpo_token') this.verificarSesion();
  }

  private verificarSesion(): void {
    const ruta = window.location.pathname;
    const esPublica = RUTAS_PUBLICAS.some(r => ruta === r || ruta.startsWith(r + '/'));

    if (!esPublica && !this.authService.estaAutenticado()) {
      this.router.navigate(['/login'], { replaceUrl: true });
    }
  }

  private actualizarVisibilidadMenu(url: string): void {
    const ruta = url.split(/[?#]/, 1)[0];
    const esPublica = RUTAS_PUBLICAS.some(r => ruta === r || ruta.startsWith(r + '/'));
    this.mostrarMenu.set(this.authService.estaAutenticado() && !esPublica);
  }
}
