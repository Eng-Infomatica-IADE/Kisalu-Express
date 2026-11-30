import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { Observable, map } from 'rxjs';

export interface DadosConfirmacao {
  titulo: string;
  mensagem: string;
  nota?: string;
  confirmar?: string;
  cancelar?: string;
  perigo?: boolean;
}

@Component({
  selector: 'app-confirmar-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>{{ dados.titulo }}</h2>
    <mat-dialog-content>
      <p>{{ dados.mensagem }}</p>
      @if (dados.nota) {
        <p class="k-nota">{{ dados.nota }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button [mat-dialog-close]="false">{{ dados.cancelar ?? 'Cancelar' }}</button>
      <button
        mat-flat-button
        [class.k-botao-perigo]="dados.perigo"
        [mat-dialog-close]="true"
        cdkFocusInitial
      >
        {{ dados.confirmar ?? 'Confirmar' }}
      </button>
    </mat-dialog-actions>
  `,
})
export class ConfirmarDialog {
  protected readonly dados = inject<DadosConfirmacao>(MAT_DIALOG_DATA);
}

/** Abre o diálogo de confirmação e emite true só se o admin confirmar. */
export function confirmar(dialog: MatDialog, dados: DadosConfirmacao): Observable<boolean> {
  return dialog
    .open<ConfirmarDialog, DadosConfirmacao, boolean>(ConfirmarDialog, {
      data: dados,
      width: '440px',
    })
    .afterClosed()
    .pipe(map((r) => r === true));
}
