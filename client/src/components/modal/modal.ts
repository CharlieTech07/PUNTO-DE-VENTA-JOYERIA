import { Component, HostListener, input, output } from '@angular/core';
import { TranslatePipe } from '../../services/translate.pipe';

@Component({
  selector: 'app-modal',
  standalone: true,
  imports: [TranslatePipe],
  templateUrl: './modal.html'
})
export class ModalComponent {
  public readonly abierto = input<boolean>(false);
  public readonly titulo = input<string>('');
  public readonly subtitulo = input<string>('');
  public readonly cerrar = output<void>();

  @HostListener('document:keydown.escape')
  public alPresionarEscape(): void {
    if (this.abierto()) {
      this.cerrar.emit();
    }
  }

  public alClicFondo(evento: MouseEvent): void {
    if (evento.target === evento.currentTarget) {
      this.cerrar.emit();
    }
  }
}
