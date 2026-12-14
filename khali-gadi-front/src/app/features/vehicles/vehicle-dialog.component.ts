import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MATERIAL } from '../../shared/material';
import { ApiService } from '../../core/services/api.service';
import { NotifyService } from '../../core/services/notify.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { BodyType, Vehicle, VehicleType } from '../../core/models';

/** Add / edit a vehicle. Closes with the saved Vehicle. */
@Component({
  standalone: true,
  imports: [ReactiveFormsModule, ...MATERIAL, TPipe],
  template: `
    <h2 mat-dialog-title>{{ (data?.vehicle ? 'vehicles.edit' : 'vehicles.add') | t }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content>
        <mat-form-field appearance="outline" class="mt-2">
          <mat-label>{{ 'vehicles.number' | t }}</mat-label>
          <input matInput formControlName="number" autocapitalize="characters" maxlength="15" class="text-uppercase" />
          <mat-hint>{{ 'vehicles.numberHint' | t }}</mat-hint>
          @if (serverErr()['number']) { <mat-error>{{ serverErr()['number'] }}</mat-error> }
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>{{ 'vehicles.type' | t }}</mat-label>
          <mat-select formControlName="type">
            @for (v of types; track v) { <mat-option [value]="v">{{ 'vt.' + v | t }}</mat-option> }
          </mat-select>
        </mat-form-field>
        <div class="row g-2">
          <div class="col-6">
            <mat-form-field appearance="outline">
              <mat-label>{{ 'vehicles.capacity' | t }}</mat-label>
              <input matInput type="number" formControlName="capacityTons" min="0.1" max="100" step="0.1" inputmode="decimal" />
            </mat-form-field>
          </div>
          <div class="col-6">
            <mat-form-field appearance="outline">
              <mat-label>{{ 'vehicles.body' | t }}</mat-label>
              <mat-select formControlName="bodyType">
                @for (b of bodies; track b) { <mat-option [value]="b">{{ 'body.' + b | t }}</mat-option> }
              </mat-select>
            </mat-form-field>
          </div>
        </div>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>{{ 'common.cancel' | t }}</button>
        <button mat-flat-button color="primary" type="submit" [disabled]="form.invalid || busy()">{{ 'common.save' | t }}</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class VehicleDialogComponent {
  readonly data = inject<{ vehicle?: Vehicle } | null>(MAT_DIALOG_DATA, { optional: true });
  private readonly ref = inject(MatDialogRef<VehicleDialogComponent>);
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  readonly types: VehicleType[] = ['mini-truck', 'pickup', 'tempo', 'truck', 'trailer', 'container'];
  readonly bodies: BodyType[] = ['open', 'closed', 'container', 'refrigerated'];
  readonly busy = signal(false);
  readonly serverErr = signal<Record<string, string>>({});

  readonly form = new FormGroup({
    number: new FormControl(this.data?.vehicle?.number ?? '', { nonNullable: true, validators: [Validators.required, Validators.minLength(6)] }),
    type: new FormControl<VehicleType>(this.data?.vehicle?.type ?? 'tempo', { nonNullable: true }),
    capacityTons: new FormControl<number>(this.data?.vehicle?.capacityTons ?? 1, { nonNullable: true, validators: [Validators.required, Validators.min(0.1), Validators.max(100)] }),
    bodyType: new FormControl<BodyType>(this.data?.vehicle?.bodyType ?? 'open', { nonNullable: true }),
  });

  save(): void {
    this.busy.set(true);
    const body = this.form.getRawValue();
    const req = this.data?.vehicle ? this.api.updateVehicle(this.data.vehicle.id, body) : this.api.addVehicle(body);
    req.subscribe({
      next: (v) => {
        this.notify.success('vehicles.saved');
        this.ref.close(v);
      },
      error: (e) => {
        this.busy.set(false);
        this.serverErr.set(this.notify.fieldErrors(e));
        this.notify.error(e);
      },
    });
  }
}
