import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MenuComponent } from '../../components/menu/menu';
import { EmpleadosComponent } from '../empleados/empleados';
import { TranslatePipe } from '../../services/translate.pipe';

@Component({
  selector: 'app-alta-usuarios',
  standalone: true,
  imports: [RouterLink, MenuComponent, EmpleadosComponent, TranslatePipe],
  templateUrl: './alta-usuarios.html',
  styleUrls: ['./alta-usuarios.css']
})
export class AltaUsuariosComponent {}
