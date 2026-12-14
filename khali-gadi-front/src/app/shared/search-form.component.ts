import { Component, EventEmitter, Input, OnChanges, Output, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { City, VehicleKind } from '../core/models';
import { TPipe } from '../core/i18n/t.pipe';
import { NotifyService } from '../core/services/notify.service';
import { I18nService } from '../core/i18n/i18n.service';
import { addDays, fromIsoDate, toIsoDate, today } from '../core/util';
import { CityAutocompleteComponent } from './city-autocomplete.component';

export interface SearchSubmit { from: City | null; to: City | null; date?: string; kind: VehicleKind | '' }

@Component({
  selector: 'kg-search-form',
  standalone: true,
  imports: [ReactiveFormsModule, MatButtonModule, MatButtonToggleModule, MatIconModule, MatDatepickerModule, MatFormFieldModule, MatInputModule, TPipe, CityAutocompleteComponent],
  template: `
    <form class="row g-2 align-items-start" (submit)="$event.preventDefault(); submit()">
      <div class="col-12 mb-1">
        <mat-button-toggle-group [formControl]="kind" class="kind" [attr.aria-label]="'search.lookingFor' | t" (change)="compact && submit()">
          <mat-button-toggle value=""><span class="material-icons">apps</span>{{ 'kind.all' | t }}</mat-button-toggle>
          <mat-button-toggle value="goods"><span class="material-icons">local_shipping</span>{{ 'kind.goods' | t }}</mat-button-toggle>
          <mat-button-toggle value="passenger"><span class="material-icons">airline_seat_recline_normal</span>{{ 'kind.passenger' | t }}</mat-button-toggle>
        </mat-button-toggle-group>
      </div>
      <div class="col-12 col-md-4 position-relative">
        <kg-city [control]="from" [label]="'home.from' | t" icon="trip_origin" [dense]="true" />
        <button type="button" class="swap d-none d-md-grid" (click)="swap()" aria-label="Swap"><span class="material-icons">swap_horiz</span></button>
      </div>
      <div class="col-12 col-md-4">
        <kg-city [control]="to" [label]="'home.to' | t" icon="place" [dense]="true" />
      </div>
      <div class="col-7 col-md-2">
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ 'home.date' | t }}</mat-label>
          <input matInput [matDatepicker]="dp" [formControl]="date" [min]="min" [placeholder]="'search.anyDate' | t" (click)="dp.open()" readonly />
          @if (date.value) {
            <button matSuffix type="button" class="clear" (click)="date.setValue(null)" aria-label="Clear date"><span class="material-icons">close</span></button>
          } @else {
            <mat-datepicker-toggle matIconSuffix [for]="dp" />
          }
          <mat-datepicker #dp />
        </mat-form-field>
      </div>
      <div class="col-5 col-md-2">
        <button mat-flat-button color="accent" type="submit" class="w-100 submit">
          <mat-icon>search</mat-icon>{{ compact ? ('common.search' | t) : ('home.searchBtn' | t) }}
        </button>
      </div>
      @if (!compact) {
        <div class="col-12 d-flex gap-2 flex-wrap mt-1">
          <button type="button" class="chip" (click)="setDate(0)">{{ 'common.today' | t }}</button>
          <button type="button" class="chip" (click)="setDate(1)">{{ 'common.tomorrow' | t }}</button>
          <button type="button" class="chip" (click)="setDate(2)">{{ i18n.date(iso(2)) }}</button>
          <button type="button" class="chip" (click)="setDate(3)">{{ i18n.date(iso(3)) }}</button>
        </div>
      }
    </form>
  `,
  styles: [`
    .submit { height: 56px; }
    .kind { font-size: .85rem; }
    .kind .material-icons { font-size: 18px; vertical-align: -4px; margin-right: 4px; }
    .swap { position: absolute; right: -14px; top: 12px; z-index: 2; width: 32px; height: 32px; border-radius: 50%; border: 1px solid var(--kg-border); background: #fff; place-items: center; cursor: pointer; color: var(--kg-navy); box-shadow: var(--kg-shadow); }
    .clear { border: 0; background: transparent; cursor: pointer; color: #5b6478; padding: 0 8px; display: flex; }
    .chip { border: 1px solid var(--kg-border); background: #fff; border-radius: 999px; padding: 4px 12px; font: inherit; font-size: .8rem; font-weight: 600; color: var(--kg-navy-2); cursor: pointer; }
    .chip:hover { border-color: var(--kg-navy-2); }
  `],
})
export class SearchFormComponent implements OnChanges {
  @Input() initialFrom: City | null = null;
  @Input() initialTo: City | null = null;
  @Input() initialDate?: string;
  @Input() initialKind: VehicleKind | '' = '';
  @Input() compact = false;
  @Output() search = new EventEmitter<SearchSubmit>();

  readonly i18n = inject(I18nService);
  private readonly notify = inject(NotifyService);
  readonly min = today();
  readonly from = new FormControl<City | string | null>(null);
  readonly to = new FormControl<City | string | null>(null);
  readonly date = new FormControl<Date | null>(null);
  readonly kind = new FormControl<VehicleKind | ''>('', { nonNullable: true });

  ngOnChanges(): void {
    if (this.initialFrom) this.from.setValue(this.initialFrom);
    if (this.initialTo) this.to.setValue(this.initialTo);
    if (this.initialDate) this.date.setValue(fromIsoDate(this.initialDate));
    this.kind.setValue(this.initialKind ?? '', { emitEvent: false });
  }

  iso(n: number): string {
    return toIsoDate(addDays(today(), n))!;
  }

  setDate(n: number): void {
    this.date.setValue(addDays(today(), n));
    this.submit();
  }

  swap(): void {
    const f = this.from.value;
    this.from.setValue(this.to.value);
    this.to.setValue(f);
  }

  submit(): void {
    const from = typeof this.from.value === 'object' ? this.from.value : null;
    const to = typeof this.to.value === 'object' ? this.to.value : null;
    if (!from && !to) {
      if (this.compact) return void this.search.emit({ from, to, date: toIsoDate(this.date.value), kind: this.kind.value });
      this.notify.info(this.i18n.t('search.chooseCity'));
      return;
    }
    this.search.emit({ from, to, date: toIsoDate(this.date.value), kind: this.kind.value });
  }
}
