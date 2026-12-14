import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MATERIAL } from '../../shared/material';
import { ApiService } from '../../core/services/api.service';
import { NotifyService } from '../../core/services/notify.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { City, LoadRequest, VehicleType } from '../../core/models';
import { addDays, toIsoDate, today } from '../../core/util';
import { CityAutocompleteComponent, cityValidator } from '../../shared/city-autocomplete.component';

@Component({
  selector: 'app-alerts',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, ...MATERIAL, TPipe, CityAutocompleteComponent],
  template: `
    <div class="container-xl kg-page">
      <h1 class="kg-page-title">{{ 'alerts.title' | t }}</h1>
      <p class="kg-muted">{{ 'alerts.sub' | t }}</p>
      <div class="row g-4">
        <div class="col-12 col-lg-5">
          <form class="kg-card kg-card-pad" [formGroup]="form" (ngSubmit)="create()">
            <h2 class="kg-section-title">{{ 'alerts.create' | t }}</h2>
            <kg-city [control]="from" [label]="'home.from' | t" icon="trip_origin" />
            <kg-city [control]="to" [label]="'home.to' | t" icon="place" />
            <mat-form-field appearance="outline">
              <mat-label>{{ 'alerts.dateFrom' | t }} – {{ 'alerts.dateTo' | t }}</mat-label>
              <mat-date-range-input [rangePicker]="rp" [min]="min" [max]="max">
                <input matStartDate formControlName="dateFrom" readonly />
                <input matEndDate formControlName="dateTo" readonly />
              </mat-date-range-input>
              <mat-datepicker-toggle matIconSuffix [for]="rp" />
              <mat-date-range-picker #rp />
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>{{ 'alerts.types' | t }} ({{ 'common.optional' | t }})</mat-label>
              <mat-select formControlName="vehicleTypes" multiple>
                @for (v of types; track v) { <mat-option [value]="v">{{ 'vt.' + v | t }}</mat-option> }
              </mat-select>
            </mat-form-field>
            <button mat-flat-button color="primary" class="w-100" type="submit" [disabled]="busy()"><mat-icon>notifications_active</mat-icon>{{ 'alerts.create' | t }}</button>
          </form>
        </div>
        <div class="col-12 col-lg-7">
          @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
          @for (a of alerts(); track a.id) {
            <div class="kg-card kg-card-pad mb-3 d-flex flex-wrap align-items-center gap-3" [class.opacity-50]="!a.active">
              <div class="kg-icon-box saffron"><span class="material-icons">notifications</span></div>
              <div class="flex-grow-1">
                <a class="kg-route text-decoration-none text-reset" [routerLink]="['/search']" [queryParams]="{ from: a.from.id, to: a.to.id }">{{ i18n.city(a.from) }}<span class="arrow">→</span>{{ i18n.city(a.to) }}</a>
                <div class="kg-small kg-muted">{{ i18n.date(a.dateFrom) }} – {{ i18n.date(a.dateTo) }}@if (a.vehicleTypes.length) { · {{ typesText(a) }} }</div>
                <div class="kg-xs kg-muted">{{ 'alerts.notified' | t: { n: a.notifiedCount } }}</div>
              </div>
              <mat-slide-toggle [checked]="a.active" (change)="toggle(a, $event.checked)" color="primary">{{ (a.active ? 'alerts.active' : 'alerts.paused') | t }}</mat-slide-toggle>
              <button mat-icon-button (click)="remove(a)" [attr.aria-label]="'common.delete' | t"><mat-icon>delete_outline</mat-icon></button>
            </div>
          } @empty {
            @if (!loading()) { <div class="kg-card kg-empty"><span class="material-icons">notifications_none</span><p class="kg-muted mt-2 mb-0">{{ 'alerts.none' | t }}</p></div> }
          }
        </div>
      </div>
    </div>
  `,
})
export class AlertsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  readonly i18n = inject(I18nService);
  readonly alerts = signal<LoadRequest[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly types: VehicleType[] = ['mini-truck', 'pickup', 'tempo', 'truck', 'trailer', 'container'];
  readonly min = today();
  readonly max = addDays(today(), 90);
  readonly from = new FormControl<City | string | null>(null, { validators: [cityValidator()] });
  readonly to = new FormControl<City | string | null>(null, { validators: [cityValidator()] });
  readonly form = new FormGroup({
    dateFrom: new FormControl<Date | null>(today(), { validators: [Validators.required] }),
    dateTo: new FormControl<Date | null>(addDays(today(), 14), { validators: [Validators.required] }),
    vehicleTypes: new FormControl<VehicleType[]>([], { nonNullable: true }),
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.api.loadRequests().subscribe({ next: (a) => (this.alerts.set(a), this.loading.set(false)), error: (e) => (this.loading.set(false), this.notify.error(e)) });
  }

  typesText(a: LoadRequest): string {
    return a.vehicleTypes.map((v) => this.i18n.t('vt.' + v)).join(', ');
  }

  create(): void {
    this.from.markAsTouched();
    this.to.markAsTouched();
    if (this.from.invalid || this.to.invalid || this.form.invalid) return;
    const v = this.form.getRawValue();
    this.busy.set(true);
    this.api.createLoadRequest({ fromId: (this.from.value as City).id, toId: (this.to.value as City).id, dateFrom: toIsoDate(v.dateFrom)!, dateTo: toIsoDate(v.dateTo)!, vehicleTypes: v.vehicleTypes }).subscribe({
      next: () => {
        this.busy.set(false);
        this.notify.success('alerts.created');
        this.from.reset();
        this.to.reset();
        this.load();
      },
      error: (e) => (this.busy.set(false), this.notify.error(e)),
    });
  }

  toggle(a: LoadRequest, active: boolean): void {
    this.api.toggleLoadRequest(a.id, active).subscribe({ next: () => this.load(), error: (e) => this.notify.error(e) });
  }

  remove(a: LoadRequest): void {
    this.api.deleteLoadRequest(a.id).subscribe({ next: () => (this.notify.success('alerts.deleted'), this.load()), error: (e) => this.notify.error(e) });
  }
}
