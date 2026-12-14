import { Component, Input, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { Trip } from '../core/models';
import { I18nService } from '../core/i18n/i18n.service';
import { TPipe } from '../core/i18n/t.pipe';
import { VEHICLE_ICONS } from '../core/util';
import { StarsComponent } from './stars.component';

@Component({
  selector: 'kg-trip-card',
  standalone: true,
  imports: [RouterLink, MatIconModule, TPipe, StarsComponent],
  styles: [`:host { display: block; height: 100%; }`],
  template: `
    <a class="kg-card kg-card-pad h-100 d-flex flex-column" [routerLink]="['/trips', trip.id]">
      <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
        <span class="kg-pill saffron"><span class="material-icons">event</span>{{ i18n.date(trip.departDate) }}@if (trip.flexDays) { · ±{{ trip.flexDays }} }</span>
        @if (trip.vehicleVerified) {
          <span class="kg-pill success"><span class="material-icons">verified</span>{{ 'common.verified' | t }}</span>
        }
      </div>

      <div class="kg-route fs-5 mb-1">{{ i18n.city(trip.from) }}<span class="arrow">→</span>{{ i18n.city(trip.to) }}</div>
      @if (trip.via.length) {
        <div class="kg-muted kg-small mb-2">{{ 'trip.viaList' | t: { cities: viaText() } }}</div>
      } @else { <div class="mb-2"></div> }

      <div class="d-flex flex-wrap gap-2 mb-3">
        <span class="kg-pill"><span class="material-icons">{{ icons[trip.vehicleType] }}</span>{{ 'vt.' + trip.vehicleType | t }}</span>
        <span class="kg-pill">
          <span class="material-icons">inventory</span>
          {{ trip.capacity.mode === 'full' ? ('trip.full' | t) + ' · ' + trip.capacity.tons + ' ' + ('common.t' | t) : ('trip.part' | t: { t: trip.capacity.tons }) }}
        </span>
        @if (showStatus && trip.status !== 'open') { <span class="kg-pill muted">{{ 'status.' + trip.status | t }}</span> }
      </div>

      <div class="mt-auto d-flex justify-content-between align-items-end gap-2">
        <div>
          <div class="fw-semibold">{{ trip.driver.name }}</div>
          <kg-stars [avg]="trip.driver.rating.avg" [count]="trip.driver.rating.count" [newLabel]="'trip.newUser' | t" />
        </div>
        <div class="text-end">
          <div class="fw-800 fs-5" style="color: var(--kg-navy)">{{ i18n.money(trip.price.amount) }}</div>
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
  viaText(): string {
    return this.trip.via.map((c) => this.i18n.city(c)).join(', ');
  }
}
