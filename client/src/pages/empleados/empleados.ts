import { Component, Input, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { UsuariosService, Empleado, NuevoEmpleadoPayload } from '../../services/usuarios.services';
import { SucursalesService, Sucursal } from '../../services/sucursales.services';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { ConfirmacionService } from '../../services/confirmacion.service';
import { LanguageService } from '../../services/lenguage.service';
import { ModalComponent } from '../../components/modal/modal';
import { TranslatePipe } from '../../services/translate.pipe';

// Mismo formato que valida el servidor (y la base)
const FORMATO_USUARIO = /^[a-z0-9._]{3,30}$/;

// "Camila Ñúñez" -> "camila.nunez": sin acentos, minúsculas y solo caracteres válidos
function limpiarUsuario(texto: string): string {
  return texto
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '.')
    .replace(/[^a-z0-9._]/g, '')
    .replace(/\.{2,}/g, '.')
    .slice(0, 30);
}

@Component({
  selector: 'app-empleados',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './empleados.html',
  styleUrls: ['./empleados.css']
})
export class EmpleadosComponent implements OnInit {
  @Input() modo: 'directorio' | 'alta' = 'directorio';

  private usuariosService = inject(UsuariosService);
  private sucursalesService = inject(SucursalesService);
  private authService = inject(AuthService);
  private toast = inject(ToastService);
  private confirmacion = inject(ConfirmacionService);
  private language = inject(LanguageService);
  private cd = inject(ChangeDetectorRef);

  public usuarioActual = this.authService.obtenerUsuario();

  public listaEmpleados: Empleado[] = [];
  public listaSucursales: Sucursal[] = [];
  public cargando: boolean = true;
  public guardando: boolean = false;
  public editandoId: number | null = null;
  public mensajeExito: string | null = null;
  // Mientras no lo escriban a mano, el usuario se sugiere solo con nombre y apellido
  private usuarioEscritoAMano = false;

  public formulario: NuevoEmpleadoPayload = this.formularioInicial();

  // Reglas de alta: el Administrador da de alta Administradores y Gerentes;
  // el Gerente solo da de alta Cajeros, y únicamente en su propia sucursal.
  public get esAdmin(): boolean {
    return this.usuarioActual?.rol === 'Administrador';
  }

  public get esGerente(): boolean {
    return this.usuarioActual?.rol === 'Gerente';
  }

  public get rolesDisponibles(): Array<'Administrador' | 'Gerente' | 'Cajero'> {
    if (this.esAdmin) {
      // Al editar se permite cualquier rol para poder corregir también a los cajeros existentes
      return this.editandoId ? ['Administrador', 'Gerente', 'Cajero'] : ['Administrador', 'Gerente'];
    }
    // Gerente: el rol no se puede cambiar; al crear solo existe Cajero
    return this.editandoId ? [this.formulario.rol] : ['Cajero'];
  }

  public get totalActivos(): number {
    return this.listaEmpleados.filter(e => e.activo).length;
  }

  // Un Gerente solo puede gestionar a los cajeros de su sucursal
  public puedeGestionar(emp: Empleado): boolean {
    if (this.esAdmin) return true;
    return this.esGerente && emp.rol === 'Cajero';
  }

  private formularioInicial(): NuevoEmpleadoPayload {
    const esAdmin = this.usuarioActual?.rol === 'Administrador';
    return {
      nombres: '',
      apellido_paterno: '',
      apellido_materno: '',
      nombre_usuario: '',
      correo: '',
      contrasena: '',
      rol: esAdmin ? 'Gerente' : 'Cajero',
      id_sucursal: esAdmin ? null : (this.usuarioActual?.id_sucursal ?? null)
    };
  }

  ngOnInit(): void {
    this.cargarDatos();
  }

  public cargarDatos(): void {
    if (this.modo === 'directorio') {
      this.cargando = true;
      this.usuariosService.obtenerUsuarios().subscribe({
        next: (empleados) => {
          this.listaEmpleados = empleados;
          this.cargando = false;
          this.cd.detectChanges();
        },
        error: (err) => {
          console.error('Error al cargar empleados:', err);
          this.cargando = false;
        }
      });
    }

    this.sucursalesService.getSucursales().subscribe({
      next: (sucursales) => {
        this.listaSucursales = sucursales;
        if (sucursales.length > 0 && this.formulario.id_sucursal === null) {
          this.formulario.id_sucursal = Number(sucursales[0].id);
        }
        this.cd.detectChanges();
      },
      error: (err) => console.error('Error al cargar sucursales:', err)
    });
  }

  public alCambiarRol(): void {
    if (this.formulario.rol === 'Administrador') {
      this.formulario.id_sucursal = null;
    } else if (!this.formulario.id_sucursal && this.listaSucursales.length > 0) {
      this.formulario.id_sucursal = Number(this.listaSucursales[0].id);
    }
  }

  // Postgres manda los id como texto ("1") y el formulario los guarda como número (1):
  // sin esto la lista de sucursales se veía vacía aunque sí había una elegida
  public mismaSucursal = (a: unknown, b: unknown): boolean => a != null && b != null && Number(a) === Number(b);

  public sugerirUsuario(): void {
    if (this.editandoId || this.usuarioEscritoAMano) return;
    const primerNombre = this.formulario.nombres.trim().split(/\s+/)[0] || '';
    const apellido = this.formulario.apellido_paterno.trim();
    this.formulario.nombre_usuario = limpiarUsuario([primerNombre, apellido].filter(Boolean).join('.'));
  }

  // Se limpia mientras escriben (minúsculas, sin acentos ni espacios), para que no haya sorpresas al guardar
  public alEscribirUsuario(campo: HTMLInputElement): void {
    const limpio = limpiarUsuario(campo.value);
    if (campo.value !== limpio) campo.value = limpio;
    this.formulario.nombre_usuario = limpio;
    this.usuarioEscritoAMano = limpio !== '';
  }

  public abrirModalNuevo(): void {
    this.cancelarEdicion();
    this.modalAbierto = true;
  }

  public seleccionarParaEditar(emp: Empleado): void {
    this.editandoId = emp.id;
    this.modalAbierto = true;
    this.formulario = {
      nombres: emp.nombres,
      apellido_paterno: emp.apellido_paterno,
      apellido_materno: emp.apellido_materno || '',
      nombre_usuario: emp.nombre_usuario || '',
      correo: emp.correo,
      contrasena: '',
      rol: emp.rol,
      id_sucursal: emp.id_sucursal
    };
  }

  public cancelarEdicion(): void {
    this.editandoId = null;
    this.modalAbierto = false;
    this.usuarioEscritoAMano = false;
    this.formulario = this.formularioInicial();
    if (this.esAdmin && this.listaSucursales.length > 0) {
      this.formulario.id_sucursal = Number(this.listaSucursales[0].id);
    }
  }

  public guardar(): void {
    this.mensajeExito = null;

    if (!this.formulario.nombres.trim() || !this.formulario.apellido_paterno.trim() || !this.formulario.correo.trim()) {
      this.toast.mostrar('Completa los campos obligatorios (*)', 'aviso');
      return;
    }

    if (!FORMATO_USUARIO.test(this.formulario.nombre_usuario)) {
      this.toast.mostrar('El nombre de usuario debe tener de 3 a 30 caracteres: letras minúsculas, números, punto o guion bajo.', 'aviso', 4200);
      return;
    }

    if (!this.editandoId && !this.formulario.contrasena) {
      this.toast.mostrar('La contraseña inicial es requerida.', 'aviso');
      return;
    }

    // El login pide al menos 8: con menos, el empleado no podría entrar nunca
    if (this.formulario.contrasena && this.formulario.contrasena.trim().length < 8) {
      this.toast.mostrar('La contraseña debe tener al menos 8 caracteres.', 'aviso');
      return;
    }

    const sucursalDelFormulario = this.esGerente
      ? Number(this.usuarioActual?.id_sucursal)   // el servidor igual la valida contra el token
      : Number(this.formulario.id_sucursal);

    const payload = {
      ...this.formulario,
      id_sucursal: this.formulario.rol === 'Administrador' ? null : sucursalDelFormulario
    };

    this.guardando = true;

    if (this.editandoId) {
      this.usuariosService.actualizarUsuario(this.editandoId, payload).subscribe({
        next: (resp) => {
          this.guardando = false;
          this.toast.mostrar(resp.mensaje || 'Empleado actualizado correctamente.', 'ok');
          this.cancelarEdicion();
          this.cargarDatos();
        },
        error: (err) => {
          this.guardando = false;
          this.toast.mostrar(err.error?.error || 'Error al actualizar empleado', 'error', 4200);
        }
      });
    } else {
      this.usuariosService.crearUsuario(payload).subscribe({
        next: (resp) => {
          this.guardando = false;
          this.mensajeExito = resp.correoEnviado
            ? `¡${resp.usuario.nombres} quedó registrado! Se envió la bienvenida a ${resp.usuario.correo}. Puedes dar de alta a otra persona o consultar el directorio.`
            : `¡${resp.usuario.nombres} quedó registrado! No se pudo enviar el correo de bienvenida. Puedes dar de alta a otra persona o consultar el directorio.`;
          this.cancelarEdicion();
          this.cargarDatos();
        },
        error: (err) => {
          this.guardando = false;
          this.toast.mostrar(err.error?.error || 'Error al crear usuario', 'error', 4200);
        }
      });
    }
  }

  public async alternarEstado(emp: Empleado): Promise<void> {
    const accion = emp.activo ? 'desactivar' : 'activar';
    const confirmado = await this.confirmacion.pedir({
      titulo: emp.activo ? 'Desactivar empleado' : 'Activar empleado',
      mensaje: this.language.t('¿Deseas {accion} a {nombre}?')
        .replace('{accion}', this.language.t(accion))
        .replace('{nombre}', emp.nombres),
      textoConfirmar: emp.activo ? 'Desactivar' : 'Activar',
      peligroso: emp.activo
    });
    if (!confirmado) return;

    this.usuariosService.cambiarEstado(emp.id, !emp.activo).subscribe({
      next: (resp) => {
        emp.activo = resp.usuario.activo;
        this.toast.mostrar(emp.activo ? 'Empleado activado.' : 'Empleado desactivado.', 'ok');
        this.cd.detectChanges();
      },
      error: (err) => this.toast.mostrar(err.error?.error || `Error al ${accion} usuario`, 'error', 4200)
    });
  }
}
