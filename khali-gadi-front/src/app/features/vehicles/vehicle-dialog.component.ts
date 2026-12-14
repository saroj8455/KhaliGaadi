import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, FormGroupDirective, NgForm, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ErrorStateMatcher } from '@angular/material/core';
import { MATERIAL } from '../../shared/material';
import { ApiService } from '../../core/services/api.service';
import { NotifyService } from '../../core/services/notify.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { BodyType, GOODS_TYPES, PASSENGER_TYPES, Registration, Vehicle, VehicleInput, VehicleKind, VehicleModel, VehicleType, kindOf } from '../../core/models';
import { VEHICLE_ICONS } from '../../core/util';

/** Show a field as invalid only after the user typed in it, or pressed Save (not just because focus moved on). */
class AfterEditErrorMatcher implements ErrorStateMatcher {
  isErrorState(control: AbstractControl | null, form: FormGroupDirective | NgForm | null): boolean {
    return !!control && control.invalid && (control.dirty || !!form?.submitted);
  }
}

/** Add / edit a vehicle. Closes with the saved Vehicle. */
@Component({
  standalone: true,
  imports: [ReactiveFormsModule, ...MATERIAL, TPipe],
  template: `
    <h2 mat-dialog-title>{{ (data?.vehicle ? 'vehicles.edit' : 'vehicles.add') | t }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-dialog-content class="fields">
        <mat-button-toggle-group class="kind-toggle mt-2" [value]="kind()" (change)="setKind($event.value)" [attr.aria-label]="'vehicles.kind' | t">
          <mat-button-toggle value="goods"><mat-icon>local_shipping</mat-icon> {{ 'kind.goods' | t }}</mat-button-toggle>
          <mat-button-toggle value="passenger"><mat-icon>directions_car</mat-icon> {{ 'kind.passenger' | t }}</mat-button-toggle>
        </mat-button-toggle-group>

        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ 'vehicles.number' | t }}</mat-label>
          <input matInput formControlName="number" autocapitalize="characters" maxlength="15" class="text-uppercase" [errorStateMatcher]="matcher" />
          @if (serverErr()['number']) { <mat-error>{{ serverErr()['number'] }}</mat-error> }
          @else if (form.controls.number.invalid) { <mat-error>{{ 'vehicles.numberRequired' | t }}</mat-error> }
          @else { <mat-hint>{{ 'vehicles.numberHint' | t }}</mat-hint> }
        </mat-form-field>

        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ 'vehicles.model' | t }}</mat-label>
          <mat-icon matPrefix class="me-1 kg-muted">{{ kind() === 'passenger' ? 'directions_car' : 'local_shipping' }}</mat-icon>
          <input matInput formControlName="model" [matAutocomplete]="auto" maxlength="60" autocomplete="off" />
          @if (modelText()) {
            <button matSuffix mat-icon-button type="button" (click)="form.controls.model.setValue('')" [attr.aria-label]="'common.clear' | t"><mat-icon>close</mat-icon></button>
          }
          <mat-autocomplete #auto="matAutocomplete" [displayWith]="displayModel" (optionSelected)="pickModel($event.option.value)">
            @for (m of filtered(); track m.id) {
              <mat-option [value]="m">
                <span class="material-icons opt-icon">{{ icons[m.type] }}</span>
                <span class="opt-name">{{ m.name }}</span>
                <span class="opt-meta">{{ 'vt.' + m.type | t }} · @if (m.seats) { {{ 'vehicles.seatsN' | t: { n: m.seats } }} } @else { {{ m.capacityTons }} {{ 'common.t' | t }} }</span>
              </mat-option>
            }
            @if (modelText() && !exactMatch()) {
              <mat-option [value]="modelText()" class="custom-opt">
                <span class="material-icons opt-icon">edit</span>{{ 'vehicles.useTyped' | t: { name: modelText() } }}
              </mat-option>
            }
          </mat-autocomplete>
          <mat-hint>{{ (picked() ? 'vehicles.modelFilled' : kind() === 'passenger' ? 'vehicles.modelHintCar' : 'vehicles.modelHint') | t }}</mat-hint>
        </mat-form-field>

        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ 'vehicles.type' | t }}</mat-label>
          <mat-select formControlName="type">
            @for (v of types(); track v) { <mat-option [value]="v">{{ 'vt.' + v | t }}</mat-option> }
          </mat-select>
        </mat-form-field>
        @if (kind() === 'passenger') {
          <div class="row g-2">
            <div class="col-5">
              <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>{{ 'vehicles.seats' | t }}</mat-label>
                <input matInput type="number" formControlName="seats" min="1" max="40" step="1" inputmode="numeric" [errorStateMatcher]="matcher" />
                @if (form.controls.seats.invalid) { <mat-error>{{ 'vehicles.seatsRange' | t }}</mat-error> }
                @else { <mat-hint>{{ 'vehicles.seatsHint' | t }}</mat-hint> }
              </mat-form-field>
            </div>
            <div class="col-7">
              <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>{{ 'vehicles.registration' | t }}</mat-label>
                <mat-select formControlName="registration">
                  <mat-option value="commercial">{{ 'reg.commercial' | t }}</mat-option>
                  <mat-option value="private">{{ 'reg.private' | t }}</mat-option>
                </mat-select>
              </mat-form-field>
            </div>
          </div>
          <div class="kg-note" [class.warn]="registration() === 'private'">
            <mat-icon>{{ registration() === 'private' ? 'volunteer_activism' : 'badge' }}</mat-icon>
            <span>{{ (registration() === 'private' ? 'vehicles.privateRule' : 'vehicles.taxiRule') | t }}</span>
          </div>
        } @else {
        <div class="row g-2">
          <div class="col-6">
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ 'vehicles.capacity' | t }}</mat-label>
              <input matInput type="number" formControlName="capacityTons" min="0.1" max="100" step="0.1" inputmode="decimal" [errorStateMatcher]="matcher" />
              @if (form.controls.capacityTons.invalid) { <mat-error>{{ 'vehicles.capacityRange' | t }}</mat-error> }
            </mat-form-field>
          </div>
          <div class="col-6">
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ 'vehicles.body' | t }}</mat-label>
              <mat-select formControlName="bodyType">
                @for (b of bodies; track b) { <mat-option [value]="b">{{ 'body.' + b | t }}</mat-option> }
              </mat-select>
            </mat-form-field>
          </div>
        </div>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>{{ 'common.cancel' | t }}</button>
        <button mat-flat-button color="primary" type="submit" [disabled]="busy()">{{ 'common.save' | t }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: [`
    /* Room for hints/errors under each field so they never touch the next field's floating label. */
    .fields mat-form-field { display: block; margin-bottom: 14px; }
    .kind-toggle { display: flex; width: 100%; margin-bottom: 16px; }
    .kind-toggle mat-button-toggle { flex: 1; }
    .kind-toggle mat-icon { font-size: 18px; height: 18px; width: 18px; vertical-align: -3px; margin-right: 4px; }
    .kg-note { display: flex; gap: 8px; align-items: flex-start; font-size: .85rem; padding: 10px 12px; border-radius: 10px; background: #eef3fb; color: var(--kg-navy, #0b2545); }
    .kg-note.warn { background: #fff4e5; color: #7a4a00; }
    .kg-note mat-icon { font-size: 20px; height: 20px; width: 20px; flex: none; }
    .opt-icon { font-size: 18px; vertical-align: -4px; margin-right: 8px; color: var(--kg-muted); }
    .opt-name { font-weight: 600; }
    .opt-meta { margin-left: 8px; font-size: .8rem; color: var(--kg-muted); }
  `],
})
export class VehicleDialogComponent {
  readonly data = inject<{ vehicle?: Vehicle } | null>(MAT_DIALOG_DATA, { optional: true });
  private readonly ref = inject(MatDialogRef<VehicleDialogComponent>);
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  readonly icons = VEHICLE_ICONS;
  readonly matcher = new AfterEditErrorMatcher();
  readonly bodies: BodyType[] = ['open', 'closed', 'container', 'refrigerated'];
  readonly busy = signal(false);
  readonly serverErr = signal<Record<string, string>>({});
  readonly picked = signal(false);
  private readonly models = toSignal(this.api.vehicleModels(), { initialValue: [] as VehicleModel[] });

  readonly form = new FormGroup({
    number: new FormControl(this.data?.vehicle?.number ?? '', { nonNullable: true, validators: [Validators.required, Validators.minLength(6)] }),
    model: new FormControl<VehicleModel | string>(this.data?.vehicle?.model?.name ?? '', { nonNullable: true }),
    type: new FormControl<VehicleType>(this.data?.vehicle?.type ?? 'tempo', { nonNullable: true }),
    capacityTons: new FormControl<number>(this.data?.vehicle?.capacityTons ?? 1, { nonNullable: true, validators: [Validators.required, Validators.min(0.1), Validators.max(100)] }),
    bodyType: new FormControl<BodyType>(this.data?.vehicle?.bodyType ?? 'open', { nonNullable: true }),
    seats: new FormControl<number>(this.data?.vehicle?.seats ?? 4, { nonNullable: true, validators: [Validators.required, Validators.min(1), Validators.max(40)] }),
    registration: new FormControl<Registration>(this.data?.vehicle?.registration ?? 'commercial', { nonNullable: true }),
  });

  private readonly typeValue = toSignal(this.form.controls.type.valueChanges, { initialValue: this.form.controls.type.value });
  readonly kind = computed<VehicleKind>(() => kindOf(this.typeValue()));
  readonly types = computed<readonly VehicleType[]>(() => (this.kind() === 'passenger' ? PASSENGER_TYPES : GOODS_TYPES));
  readonly registration = toSignal(this.form.controls.registration.valueChanges, { initialValue: this.form.controls.registration.value });

  constructor() {
    this.syncValidators();
    this.form.controls.type.valueChanges.subscribe(() => this.syncValidators());
  }

  /** Only the fields of the chosen kind are validated (tons for goods, seats for passenger vehicles). */
  private syncValidators(): void {
    const passenger = this.kind() === 'passenger';
    const { capacityTons, seats } = this.form.controls;
    (passenger ? capacityTons : seats).disable({ emitEvent: false });
    (passenger ? seats : capacityTons).enable({ emitEvent: false });
  }

  /** Goods ↔ passenger: switch to a type of that kind and clear a model of the other kind. */
  setKind(kind: VehicleKind): void {
    if (kind === this.kind()) return;
    this.form.controls.type.setValue(kind === 'passenger' ? 'sedan' : 'tempo');
    const m = this.form.controls.model.value;
    const listed = typeof m === 'string' ? this.models().find((x) => x.name.toLowerCase() === m.trim().toLowerCase()) : m;
    if (listed && listed.kind !== kind) this.form.controls.model.setValue('');
    this.picked.set(false);
  }

  private readonly modelValue = toSignal(this.form.controls.model.valueChanges, { initialValue: this.form.controls.model.value });
  /** What the user typed (or the picked model's name). */
  readonly modelText = computed(() => {
    const v = this.modelValue();
    return (typeof v === 'string' ? v : v?.name ?? '').trim();
  });
  readonly filtered = computed(() => {
    const words = this.modelText().toLowerCase().split(/\s+/).filter(Boolean);
    const list = this.models().filter((m) => m.kind === this.kind());
    if (!words.length) return list.slice(0, 40);
    return list.filter((m) => {
      const hay = `${m.name} ${m.type}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    }).slice(0, 40);
  });
  readonly exactMatch = computed(() => this.models().some((m) => m.name.toLowerCase() === this.modelText().toLowerCase()));

  readonly displayModel = (v: VehicleModel | string | null): string => (typeof v === 'string' ? v : v?.name ?? '');

  /** Choosing a listed model fills in its usual type, body and capacity (the owner can still change them). */
  pickModel(v: VehicleModel | string): void {
    if (typeof v === 'string') return void this.picked.set(false);
    if (v.kind === 'passenger') this.form.patchValue({ type: v.type, seats: v.seats ?? 4 });
    else this.form.patchValue({ type: v.type, bodyType: v.bodyType ?? 'open', capacityTons: v.capacityTons ?? 1 });
    this.picked.set(true);
  }

  save(): void {
    if (this.form.invalid) return this.form.markAllAsTouched();
    this.busy.set(true);
    const { model, capacityTons, seats, registration, ...rest } = this.form.getRawValue();
    const body: VehicleInput = this.kind() === 'passenger' ? { ...rest, seats, registration } : { ...rest, capacityTons };
    const original = this.data?.vehicle?.model;
    if (typeof model !== 'string') {
      body.modelId = model.id;
    } else {
      // Typed text that matches a listed model exactly counts as that model.
      const listed = this.models().find((m) => m.name.toLowerCase() === model.trim().toLowerCase());
      if (listed) body.modelId = listed.id;
      else if (model.trim() !== (original?.name ?? '') || original?.id) body.modelName = model.trim();
    }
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
