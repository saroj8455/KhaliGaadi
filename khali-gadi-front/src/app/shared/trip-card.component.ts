import { Component, Input, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { Trip } from '../core/models';
import { I18nService } from '../core/i18n/i18n.service';
import { TPipe } from '../core/i18n/t.pipe';
import { VEHICLE_ICONS } from '../core/util';
import { StarsComponent } from './stars.component';
import { environment } from '../../environments/environment';

@Component({
  selector: 'kg-trip-card',
  standalone: true,
  imports: [RouterLink, MatIconModule, TPipe, StarsComponent],
  styles: [`
    :host { display: block; height: 100%; }
    .head { display: flex; gap: 12px; align-items: flex-start; }
    .head .route { flex: 1 1 auto; min-width: 0; }
    .thumb { flex: 0 0 auto; width: 76px; height: 57px; border-radius: 10px; object-fit: cover; background: #eef2f9; }
    .model { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  `],
  template: `
    <a class="kg-card kg-card-pad h-100 d-flex flex-column" [routerLink]="['/trips', trip.id]">
      <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
        <span class="kg-pill saffron"><span class="material-icons">event</span>{{ i18n.date(trip.departDate) }}@if (trip.flexDays) { · ±{{ trip.flexDays }} }</span>
        @if (trip.vehicleVerified) {
          <span class="kg-pill success"><span class="material-icons">verified</span>{{ 'common.verified' | t }}</span>
        }
      </div>

      <div class="head mb-2">
        <div class="route">
          <div class="kg-route fs-5 mb-1">{{ i18n.city(trip.from) }}<span class="arrow">→</span>{{ i18n.city(trip.to) }}</div>
          @if (trip.via.length) { <div class="kg-muted kg-small">{{ 'trip.viaList' | t: { cities: viaText() } }}</div> }
        </div>
        @if (trip.vehiclePhotos.length) { <img class="thumb" [src]="apiBase + trip.vehiclePhotos[0].thumb" [alt]="trip.vehicleModel || ('vt.' + trip.vehicleType | t)" loading="lazy" /> }
      </div>

      <div class="d-flex flex-wrap gap-2 mb-3">
        <span class="kg-pill model" [title]="trip.vehicleModel"><span class="material-icons">{{ icons[trip.vehicleType] }}</span>{{ trip.vehicleModel || ('vt.' + trip.vehicleType | t) }}</span>
        @if (trip.kind === 'passenger') {
          <span class="kg-pill"><span class="material-icons">event_seat</span>{{ (trip.capacity.mode === 'full' ? 'trip.wholeCar' : 'trip.seatsFree') | t: { n: trip.capacity.seats } }}</span>
          <span class="kg-pill" [class.saffron]="trip.vehicleRegistration === 'private'">
            <span class="material-icons">{{ trip.vehicleRegistration === 'private' ? 'volunteer_activism' : 'local_taxi' }}</span>{{ 'reg.short.' + trip.vehicleRegistration | t }}
          </span>
        } @else {
          <span class="kg-pill">
            <span class="material-icons">inventory</span>
            {{ trip.capacity.mode === 'full' ? ('trip.full' | t) + ' · ' + trip.capacity.tons + ' ' + ('common.t' | t) : ('trip.part' | t: { t: trip.capacity.tons }) }}
          </span>
        }
        @if (showStatus && trip.status !== 'open') { <span class="kg-pill muted">{{ 'status.' + trip.status | t }}</span> }
      </div>

      <div class="mt-auto d-flex justify-content-between align-items-end gap-2">
        <div>
          <div class="fw-semibold">{{ trip.driver.name }}</div>
          <kg-stars [avg]="trip.driver.rating.avg" [count]="trip.driver.rating.count" [newLabel]="'trip.newUser' | t" />
        </div>
        <div class="text-end">
          <div class="fw-800 fs-5" style="color: var(--kg-navy)">{{ i18n.money(trip.price.amount) }}@if (trip.price.amount != null && trip.price.per === 'seat') {<span class="kg-xs kg-muted fw-normal"> {{ 'trip.perSeat' | t }}</span>}</div>
          @if (trip.price.amount != null && trip.price.negotiable) { <div class="kg-xs kg-muted">{{ 'common.negotiable' | t }}</div> }
        </div>
      </div>
    </a>
  `,
})
export class TripCardComponent {
  @Input({ required: true }) trip!: Trip;
  @Input() showStatus = false;
  readonly i18n = inject(I18nService);
  readonly icons = VEHICLE_ICONS;
  readonly apiBase = environment.apiUrl;
  viaText(): string {
    return this.trip.via.map((c) => this.i18n.city(c)).join(', ');
  }
}
