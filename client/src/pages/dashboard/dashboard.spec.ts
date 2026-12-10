import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, provideRouter, Router } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { AppComponent } from '../../components/app.component';
import { AuthService } from '../../services/auth.service';
import { routes } from '../routes';

describe('Navegación del dashboard', () => {
  for (const [rol, primera] of [['Administrador', 'productos'], ['Gerente', 'inventario']]) {
    it(`actualiza la sección visible desde el menú de ${rol}`, async () => {
      TestBed.configureTestingModule({
        imports: [AppComponent],
        providers: [
          provideRouter(routes), provideHttpClient(), provideHttpClientTesting(),
          { provide: AuthService, useValue: {
            estaAutenticado: () => true, terminosPendientes: () => false,
            obtenerUsuario: () => ({ rol, id_sucursal: 1 }), obtenerToken: () => null
          } }
        ]
      });
      const fixture = TestBed.createComponent(AppComponent);
      const root: HTMLElement = fixture.nativeElement;
      const router = TestBed.inject(Router);
      await fixture.whenStable();
      await router.navigateByUrl('/dashboard#' + primera);
      await fixture.whenStable();
      const menu = root.querySelector('app-menu');
      expect(menu).toBeTruthy();
      for (const vista of ['sucursales', 'empleados', 'metal', 'apartados', primera]) {
        const url = '/dashboard#' + vista;
        const fin = firstValueFrom(router.events.pipe(filter(e => e instanceof NavigationEnd)));
        root.querySelector<HTMLAnchorElement>(`a[href="${url}"]`)!.click();
        await fin;
        await fixture.whenStable();
        expect(router.url).toBe(url);
        expect(root.querySelector('.vista.activa')?.id).toBe('vista-' + vista);
        expect(root.querySelector('app-menu')).toBe(menu);
      }
    });
  }
});
