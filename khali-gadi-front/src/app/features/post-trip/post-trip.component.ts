import { Component, Input, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MATERIAL } from '../../shared/material';
import { ApiService } from '../../core/services/api.service';
import { NotifyService } from '../../core/services/notify.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { City, FareCap, Trip, TripInput, Vehicle } from '../../core/models';
import { addDays, fromIsoDate, toIsoDate, today } from '../../core/util';
import { CityAutocompleteComponent, cityValidator } from '../../shared/city-autocomplete.component';
import { VehicleDialogComponent } from '../vehicles/vehicle-dialog.component';

@Component({
  selector: 'app-post-trip',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, ...MATERIAL, TPipe, CityAutocompleteComponent],
  template: `
    <div class="container kg-page" style="max-width: 760px">
      <h1 class="kg-page-title">{{ (edit ? 'post.editTitle' : 'post.title') | t }}</h1>
      <p class="kg-muted">{{ 'post.sub' | t }}</p>
      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }

      @if (!loading() && !vehicles().length) {
        <div class="kg-card kg-empty">
          <span class="material-icons">local_shipping</span>
          <h2 class="kg-section-title mt-2">{{ 'post.noVehicle' | t }}</h2>
          <p class="kg-muted">{{ 'vehicles.noneSub' | t }}</p>
          <button mat-flat-button color="accent" (click)="addVehicle()"><mat-icon>add</mat-icon>{{ 'vehicles.add' | t }}</button>
        </div>
      }

      @if (!loading() && vehicles().length) {
        <form class="kg-card kg-card-pad" [formGroup]="form" (ngSubmit)="submit()">
          <div class="section">1 · {{ 'post.vehicle' | t }}</div>
          <div class="d-flex gap-2 align-items-start">
            <mat-form-field appearance="outline" class="flex-grow-1">
              <mat-label>{{ 'post.vehicle' | t }}</mat-label>
              <mat-select formControlName="vehicleId">
                @for (v of vehicles(); track v.id) {
                  <mat-option [value]="v.id">{{ v.number }} · {{ v.model?.name || ('vt.' + v.type | t) }} · @if (v.kind === 'passenger') { {{ 'vehicles.seatsN' | t: { n: v.seats } }} } @else { {{ v.capacityTons }} {{ 'common.t' | t }} }@if (v.rc.status === 'verified') { ✓ }</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <button mat-icon-button type="button" class="mt-2" (click)="addVehicle()" [attr.aria-label]="'vehicles.add' | t"><mat-icon>add_circle_outline</mat-icon></button>
          </div>
          @if (needsVerify()) {
            <div class="kg-note warn mb-3">
              <mat-icon>verified_user</mat-icon>
              <span>{{ 'post.passengerVerify' | t }} <a routerLink="/vehicles">{{ 'nav.vehicles' | t }}</a></span>
            </div>
          }

          <div class="section">2 · {{ 'home.from' | t }} → {{ 'home.to' | t }}</div>
          <div class="row g-2">
            <div class="col-12 col-md-6"><kg-city [control]="from" [label]="'post.from' | t" icon="trip_origin" /></div>
            <div class="col-12 col-md-6"><kg-city [control]="to" [label]="'post.to' | t" icon="place" /></div>
          </div>
          <div class="kg-small fw-semibold mb-2">{{ 'post.via' | t }} <span class="kg-muted fw-normal">({{ 'common.optional' | t }})</span></div>
          <div class="d-flex flex-wrap gap-2 mb-2">
            @for (c of via(); track c.id; let i = $index) {
              <span class="kg-pill">{{ i18n.city(c) }}<button type="button" class="x" (click)="removeVia(i)" aria-label="Remove"><span class="material-icons">close</span></button></span>
            }
          </div>
          @if (via().length < 5) {
            <div class="row"><div class="col-12 col-md-6"><kg-city [control]="viaInput" [label]="'post.addVia' | t" icon="add_location_alt" [dense]="true" /></div></div>
          }

          <div class="section mt-3">3 · {{ 'post.date' | t }}</div>
          <div class="row g-2 align-items-center">
            <div class="col-12 col-md-6">
              <mat-form-field appearance="outline">
                <mat-label>{{ 'post.date' | t }}</mat-label>
                <input matInput [matDatepicker]="dp" formControlName="date" [min]="min" [max]="max" readonly (click)="dp.open()" />
                <mat-datepicker-toggle matIconSuffix [for]="dp" />
                <mat-datepicker #dp />
              </mat-form-field>
            </div>
            <div class="col-12 col-md-6 mb-3">
              <div class="kg-xs kg-muted mb-1">{{ 'post.flex' | t }}</div>
              <mat-button-toggle-group formControlName="flexDays" class="w-100">
                @for (n of [0, 1, 2, 3]; track n) { <mat-button-toggle [value]="n" class="flex-fill">{{ n === 0 ? ('post.days0' | t) : ('post.daysN' | t: { n }) }}</mat-button-toggle> }
              </mat-button-toggle-group>
            </div>
          </div>

          <div class="section">4 · {{ (passenger() ? 'post.seatsTitle' : 'post.capacity') | t }} & {{ 'trip.price' | t }}</div>
          @if (isPrivate()) {
            <div class="kg-note warn mb-3">
              <mat-icon>volunteer_activism</mat-icon>
              <span>{{ 'post.privateRule' | t }}</span>
            </div>
          } @else {
            <mat-button-toggle-group formControlName="capacityMode" class="mb-3">
              <mat-button-toggle value="full">{{ (passenger() ? 'post.wholeCar' : 'post.full') | t }}</mat-button-toggle>
              <mat-button-toggle value="part">{{ (passenger() ? 'post.shareSeats' : 'post.part') | t }}</mat-button-toggle>
            </mat-button-toggle-group>
          }
          <div class="row g-2">
            @if (passenger() && mode() === 'part') {
              <div class="col-12 col-md-4">
                <mat-form-field appearance="outline" subscriptSizing="dynamic">
                  <mat-label>{{ 'post.seats' | t }}</mat-label>
                  <input matInput type="number" formControlName="seats" min="1" [max]="vehicle()?.seats ?? 40" step="1" inputmode="numeric" />
                  <mat-hint>{{ 'post.seatsMax' | t: { n: vehicle()?.seats ?? 0 } }}</mat-hint>
                </mat-form-field>
              </div>
            }
            @if (!passenger() && mode() === 'part') {
              <div class="col-12 col-md-4">
                <mat-form-field appearance="outline">
                  <mat-label>{{ 'post.tons' | t }}</mat-label>
                  <input matInput type="number" formControlName="capacityTons" min="0.1" max="100" step="0.1" inputmode="decimal" />
                </mat-form-field>
              </div>
            }
            <div class="col-12 col-md-5">
              <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>{{ (perSeat() ? 'post.pricePerSeat' : 'post.price') | t }}@if (!isPrivate()) { ({{ 'common.optional' | t }}) }</mat-label>
                <span matTextPrefix>₹&nbsp;</span>
                <input matInput type="number" formControlName="priceAmount" min="0" [max]="isPrivate() ? cap()?.maxPerSeat ?? null : null" inputmode="numeric" />
                @if (isPrivate() && cap(); as c) {
                  <mat-hint>{{ 'post.capHint' | t: { max: c.maxPerSeat, km: c.km, rate: c.ratePerKm } }}</mat-hint>
                } @else if (isPrivate()) {
                  <mat-hint>{{ 'post.capPending' | t }}</mat-hint>
                }
              </mat-form-field>
            </div>
            @if (!isPrivate()) {
              <div class="col-12 col-md-3 d-flex align-items-center mb-3">
                <mat-checkbox formControlName="negotiable" color="primary">{{ 'post.negotiable' | t }}</mat-checkbox>
              </div>
            }
          </div>
          <div class="mb-3"></div>
          <mat-form-field appearance="outline">
            <mat-label>{{ 'post.notes' | t }} ({{ 'common.optional' | t }})</mat-label>
            <textarea matInput formControlName="notes" rows="2" maxlength="300" [placeholder]="'post.notesHint' | t"></textarea>
            <mat-hint align="end">{{ form.controls.notes.value.length }}/300</mat-hint>
          </mat-form-field>

          <div class="rules mt-2"><span class="material-icons">gavel</span>{{ (passenger() ? 'post.rulesPassenger' : 'post.rules') | t }} <a routerLink="/legal/prohibited">{{ 'footer.prohibited' | t }}</a></div>
          <div class="d-flex justify-content-end gap-2 mt-3">
            @if (edit) { <a mat-button [routerLink]="['/trips', edit]">{{ 'common.cancel' | t }}</a> }
            <button mat-flat-button color="accent" type="submit" class="submit" [disabled]="busy() || needsVerify()">
              <mat-icon>{{ edit ? 'save' : 'send' }}</mat-icon>{{ (edit ? 'post.update' : 'post.submit') | t }}
            </button>
          </div>
        </form>
      }
    </div>
  `,
  styles: [`
    .section { font-weight: 700; color: var(--kg-navy); margin: 4px 0 12px; font-size: .95rem; }
    .x { border: 0; background: none; padding: 0; margin-left: 2px; cursor: pointer; display: flex; color: inherit; }
    .rules { display: flex; gap: 8px; align-items: center; font-size: .85rem; color: var(--kg-muted); }
    .submit { min-width: 180px; height: 50px; }
    .kg-note { display: flex; gap: 8px; align-items: flex-start; font-size: .85rem; padding: 10px 12px; border-radius: 10px; background: #eef3fb; color: var(--kg-navy); }
    .kg-note.warn { background: #fff4e5; color: #7a4a00; }
    .kg-note mat-icon { font-size: 20px; height: 20px; width: 20px; flex: none; }
    .kg-note a { color: inherit; font-weight: 600; }
  `],
})
export class PostTripComponent implements OnInit {
  @Input() edit?: string;
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  readonly i18n = inject(I18nService);

  readonly vehicles = signal<Vehicle[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly via = signal<City[]>([]);
  readonly min = today();
  readonly max = addDays(today(), 60);

  readonly from = new FormControl<City | string | null>(null, { validators: [cityValidator()] });
  readonly to = new FormControl<City | string | null>(null, { validators: [cityValidator()] });
  readonly viaInput = new FormControl<City | string | null>(null);
  readonly form = new FormGroup({
    vehicleId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    date: new FormControl<Date | null>(addDays(today(), 1), { validators: [Validators.required] }),
    flexDays: new FormControl(0, { nonNullable: true }),
    capacityMode: new FormControl<'full' | 'part'>('full', { nonNullable: true }),
    capacityTons: new FormControl<number | null>(null),
    seats: new FormControl<number | null>(null),
    priceAmount: new FormControl<number | null>(null),
    negotiable: new FormControl(true, { nonNullable: true }),
    notes: new FormControl('', { nonNullable: true }),
  });

  private readonly vehicleIdValue = toSignal(this.form.controls.vehicleId.valueChanges, { initialValue: '' });
  private readonly modeValue = toSignal(this.form.controls.capacityMode.valueChanges, { initialValue: 'full' as 'full' | 'part' });
  readonly vehicle = computed(() => this.vehicles().find((v) => v.id === this.vehicleIdValue()) ?? null);
  readonly passenger = computed(() => this.vehicle()?.kind === 'passenger');
  readonly isPrivate = computed(() => this.passenger() && this.vehicle()?.registration === 'private');
  readonly needsVerify = computed(() => this.passenger() && this.vehicle()?.rc.status !== 'verified');
  readonly mode = computed(() => (this.isPrivate() ? 'part' : this.modeValue()));
  readonly perSeat = computed(() => this.passenger() && this.mode() === 'part');
  /** Private-car per-seat cap for the chosen route (null until From and To are set). */
  readonly cap = signal<FareCap | null>(null);

  ngOnInit(): void {
    this.from.valueChanges.subscribe(() => this.refreshCap());
    this.to.valueChanges.subscribe(() => this.refreshCap());
    this.form.controls.vehicleId.valueChanges.subscribe(() => setTimeout(() => this.refreshCap()));
    this.viaInput.valueChanges.subscribe((v) => {
      if (v && typeof v === 'object') {
        if (!this.via().some((c) => c.id === v.id)) this.via.update((list) => [...list, v]);
        this.refreshCap();
        setTimeout(() => this.viaInput.setValue(null));
      }
    });
    this.api.vehicles().subscribe({
      next: (v) => {
        this.vehicles.set(v);
        if (v.length && !this.form.controls.vehicleId.value) this.form.controls.vehicleId.setValue(v[0].id);
        if (this.edit) this.loadTrip(this.edit);
        else this.loading.set(false);
      },
      error: (e) => (this.loading.set(false), this.notify.error(e)),
    });
  }

  private loadTrip(id: string): void {
    this.api.trip(id).subscribe({
      next: (t: Trip) => {
        if (!t.isOwner) return this.router.navigate(['/trips', id]);
        this.from.setValue(t.from);
        this.to.setValue(t.to);
        this.via.set(t.via);
        this.form.patchValue({
          vehicleId: t.vehicleId ?? this.form.controls.vehicleId.value, date: fromIsoDate(t.departDate), flexDays: t.flexDays,
          capacityMode: t.capacity.mode, capacityTons: t.capacity.mode === 'part' ? t.capacity.tons ?? null : null,
          seats: t.capacity.mode === 'part' ? t.capacity.seats ?? null : null,
          priceAmount: t.price.amount, negotiable: t.price.negotiable, notes: t.notes,
        });
        this.loading.set(false);
        return true;
      },
      error: (e) => (this.loading.set(false), this.notify.error(e)),
    });
  }

  removeVia(i: number): void {
    this.via.update((list) => list.filter((_, idx) => idx !== i));
    this.refreshCap();
  }

  private refreshCap(): void {
    const from = this.from.value;
    const to = this.to.value;
    if (!this.isPrivate() || !from || !to || typeof from === 'string' || typeof to === 'string' || from.id === to.id) return this.cap.set(null);
    this.api.fareCap(from.id, to.id, this.via().map((c) => c.id)).subscribe({ next: (c) => this.cap.set(c), error: () => this.cap.set(null) });
  }

  addVehicle(): void {
    this.dialog.open(VehicleDialogComponent, { data: {}, width: '480px' }).afterClosed().subscribe((v: Vehicle | undefined) => {
      if (!v) return;
      this.vehicles.update((list) => [v, ...list]);
      this.form.controls.vehicleId.setValue(v.id);
    });
  }

  submit(): void {
    this.from.markAsTouched();
    this.to.markAsTouched();
    if (this.form.invalid || this.from.invalid || this.to.invalid) return;
    const v = this.form.getRawValue();
    const body: TripInput = {
      vehicleId: v.vehicleId,
      fromId: (this.from.value as City).id,
      toId: (this.to.value as City).id,
      viaIds: this.via().map((c) => c.id),
      departDate: toIsoDate(v.date)!,
      flexDays: v.flexDays,
      capacityMode: this.mode(),
      capacityTons: !this.passenger() && this.mode() === 'part' ? v.capacityTons : undefined,
      seats: this.perSeat() ? v.seats : undefined,
      priceAmount: v.priceAmount === null || (v.priceAmount as unknown) === '' ? null : Number(v.priceAmount),
      pricePer: this.perSeat() ? 'seat' : 'trip',
      negotiable: this.isPrivate() ? false : v.negotiable,
      notes: v.notes.trim(),
    };
    this.busy.set(true);
    const req = this.edit ? this.api.updateTrip(this.edit, body) : this.api.createTrip(body);
    req.subscribe({
      next: (t) => {
        this.notify.success(this.edit ? 'myTrips.updated' : 'post.posted');
        this.router.navigate(['/trips', t.id]);
      },
      error: (e) => (this.busy.set(false), this.notify.error(e)),
    });
  }
}
