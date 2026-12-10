import { Injectable, signal } from '@angular/core';

export interface OpcionesConfirmacion {
  titulo?: string;
  mensaje: string;
  textoConfirmar?: string;
  textoCancelar?: string;
  peligroso?: boolean;
}

interface SolicitudConfirmacion extends OpcionesConfirmacion {
  resolver: (aceptado: boolean) => void;
}

@Injectable({
  providedIn: 'root'
})
export class ConfirmacionService {
  public readonly actual = signal<SolicitudConfirmacion | null>(null);

  /** Abre un diálogo modal de confirmación estilizado y devuelve la decisión del usuario. */
  public pedir(opciones: OpcionesConfirmacion): Promise<boolean> {
    const pendiente = this.actual();
    if (pendiente) {
      pendiente.resolver(false);
    }

    return new Promise<boolean>((resolver) => {
      this.actual.set({
        titulo: opciones.titulo ?? 'Confirmar acción',
        mensaje: opciones.mensaje,
        textoConfirmar: opciones.textoConfirmar ?? 'Confirmar',
        textoCancelar: opciones.textoCancelar ?? 'Cancelar',
        peligroso: opciones.peligroso ?? false,
        resolver
      });
    });
  }

  public responder(aceptado: boolean): void {
    const solicitud = this.actual();
    if (!solicitud) return;
    this.actual.set(null);
    solicitud.resolver(aceptado);
  }
}
