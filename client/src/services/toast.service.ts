import { Injectable, signal } from '@angular/core';

export type TipoToast = 'ok' | 'error' | 'aviso';

export interface ToastMensaje {
  id: number;
  texto: string;
  tipo: TipoToast;
}

@Injectable({
  providedIn: 'root'
})
export class ToastService {
  private siguienteId = 1;
  public readonly mensajes = signal<ToastMensaje[]>([]);

  /** Muestra una notificación breve en pantalla y la oculta automáticamente. */
  public mostrar(texto: string, tipo: TipoToast = 'ok', duracionMs = 3200): void {
    const id = this.siguienteId++;
    this.mensajes.update(lista => [...lista.slice(-3), { id, texto, tipo }]);
    setTimeout(() => this.cerrar(id), duracionMs);
  }

  public cerrar(id: number): void {
    this.mensajes.update(lista => lista.filter(m => m.id !== id));
  }
}
