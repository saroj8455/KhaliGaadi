import { Component, DestroyRef, Input, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { catchError, debounceTime, distinctUntilChanged, of, startWith, switchMap } from 'rxjs';
import { ApiService } from '../core/services/api.service';
import { I18nService } from '../core/i18n/i18n.service';
import { City } from '../core/models';

/** City picker bound to a FormControl<City | string | null>. A valid selection is a City object. */
@Component({
  selector: 'kg-city',
  standalone: true,
  imports: [ReactiveFormsModule, MatAutocompleteModule, MatFormFieldModule, MatInputModule, MatIconModule],
  template: `
    <mat-form-field appearance="outline" [subscriptSizing]="dense ? 'dynamic' : 'fixed'">
      <mat-label>{{ label }}</mat-label>
      <mat-icon matPrefix class="me-1 kg-muted">{{ icon }}</mat-icon>
      <input matInput [formControl]="control" [matAutocomplete]="auto" autocomplete="off" [placeholder]="placeholder" />
      @if (control.value && !control.disabled) {
        <button matSuffix type="button" class="clear" (click)="control.setValue(null)" aria-label="Clear"><mat-icon>close</mat-icon></button>
      }
      <mat-autocomplete #auto="matAutocomplete" [displayWith]="display" autoActiveFirstOption>
        @for (c of options(); track c.id) {
          <mat-option [value]="c">
            <span class="fw-semibold">{{ i18n.city(c) }}</span>
            <span class="kg-muted kg-small ms-2">{{ i18n.lang() === 'hi' ? c.name : c.nameHi }} · {{ c.state }}</span>
          </mat-option>
        }
      </mat-autocomplete>
      @if (control.hasError('city')) { <mat-error>{{ errorText }}</mat-error> }
    </mat-form-field>
  `,
  styles: [`.clear { border: 0; background: transparent; cursor: pointer; color: #5b6478; padding: 0 8px; display: flex; }`],
})
export class CityAutocompleteComponent implements OnInit {
  @Input({ required: true }) control!: FormControl<City | string | null>;
  @Input() label = '';
  @Input() placeholder = '';
  @Input() icon = 'place';
  @Input() dense = false;
  @Input() errorText = 'Pick a city from the list';

  readonly i18n = inject(I18nService);
  private readonly api = inject(ApiService);
  private readonly destroyRef = inject(DestroyRef);
  readonly options = signal<City[]>([]);

  readonly display = (c: City | string | null): string => (typeof c === 'string' ? c : c ? this.i18n.city(c) : '');

  ngOnInit(): void {
    this.control.valueChanges
      .pipe(
        startWith(this.control.value),
        debounceTime(150),
        distinctUntilChanged(),
        switchMap((v) => (typeof v === 'string' || v === null ? this.api.cities(v ?? '').pipe(catchError(() => of([]))) : of(this.options()))),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((list) => this.options.set(list));
  }
}

/** Validator: value must be a selected City (not free text). */
export function cityValidator(required = true) {
  return (c: { value: unknown }) => {
    const v = c.value;
    if (v === null || v === '') return required ? { city: true } : null;
    return typeof v === 'object' ? null : { city: true };
  };
}
