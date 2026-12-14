import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MATERIAL } from '../../shared/material';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotifyService } from '../../core/services/notify.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { City } from '../../core/models';
import { CityAutocompleteComponent, cityValidator } from '../../shared/city-autocomplete.component';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, ...MATERIAL, TPipe, CityAutocompleteComponent],
  template: `
    <div class="container kg-page" style="max-width: 720px">
      <h1 class="kg-page-title">{{ 'profile.title' | t }}</h1>
      <p class="kg-muted">{{ 'profile.sub' | t }}</p>
      @if (!auth.profileComplete()) {
        <div class="notice mb-3"><span class="material-icons">info</span>{{ 'profile.incomplete' | t }}</div>
      }
      <form class="kg-card kg-card-pad" [formGroup]="form" (ngSubmit)="save()">
        <mat-form-field appearance="outline">
          <mat-label>{{ 'profile.email' | t }}</mat-label>
          <input matInput [value]="auth.user()?.email" disabled />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>{{ 'profile.name' | t }}</mat-label>
          <input matInput formControlName="name" autocomplete="name" maxlength="60" />
          @if (errors()['name']) { <mat-error>{{ errors()['name'] }}</mat-error> }
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>{{ 'profile.phone' | t }}</mat-label>
          <span matTextPrefix class="me-1">+91&nbsp;</span>
          <input matInput formControlName="phone" inputmode="tel" autocomplete="tel-national" maxlength="14" placeholder="98765 43210" />
          <mat-hint>{{ 'profile.phoneHint' | t }} @if (auth.user()?.phone && !auth.user()?.phoneVerified) { · {{ 'profile.phoneUnverified' | t }} }</mat-hint>
          @if (form.controls.phone.invalid) { <mat-error>10-digit mobile number</mat-error> }
        </mat-form-field>
        <div class="row g-2 mt-1">
          <div class="col-12 col-md-6">
            <mat-form-field appearance="outline">
              <mat-label>{{ 'profile.language' | t }}</mat-label>
              <mat-select formControlName="language">
                <mat-option value="en">English</mat-option>
                <mat-option value="hi">हिंदी</mat-option>
              </mat-select>
            </mat-form-field>
          </div>
          <div class="col-12 col-md-6">
            <kg-city [control]="homeCity" [label]="('profile.homeCity' | t) + ' (' + ('common.optional' | t) + ')'" icon="home" />
          </div>
        </div>
        <div class="d-flex flex-wrap gap-2 justify-content-end">
          <button mat-flat-button color="primary" type="submit" [disabled]="form.invalid || homeCity.invalid || busy()">{{ 'common.save' | t }}</button>
        </div>
      </form>

      <div class="kg-card kg-card-pad mt-3 d-flex flex-wrap gap-2">
        @if (auth.user(); as u) { <a mat-button color="primary" [routerLink]="['/u', u.id]"><mat-icon>badge</mat-icon>{{ 'profile.publicProfile' | t }}</a> }
        <span class="flex-grow-1"></span>
        <button mat-button (click)="logoutAll()"><mat-icon>devices</mat-icon>{{ 'profile.logoutAll' | t }}</button>
        <button mat-stroked-button color="warn" (click)="auth.logout()"><mat-icon>logout</mat-icon>{{ 'nav.logout' | t }}</button>
      </div>
    </div>
  `,
  styles: [`.notice { display: flex; gap: 8px; align-items: center; background: var(--kg-saffron-soft); color: #8a4100; padding: 12px 16px; border-radius: 12px; font-weight: 500; }`],
})
export class ProfileComponent implements OnInit {
  @Input() next?: string;
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  readonly busy = signal(false);
  readonly errors = signal<Record<string, string>>({});

  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2)] }),
    phone: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^\s*(\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\s*$/)] }),
    language: new FormControl<'en' | 'hi'>('en', { nonNullable: true }),
  });
  readonly homeCity = new FormControl<City | string | null>(null, { validators: [cityValidator(false)] });

  ngOnInit(): void {
    const u = this.auth.user();
    if (!u) return;
    this.form.patchValue({ name: u.name, phone: u.phone.replace(/^\+91/, ''), language: u.language });
    if (u.homeCity && typeof u.homeCity === 'object') {
      this.homeCity.setValue({ id: u.homeCity._id, name: u.homeCity.name.en, nameHi: u.homeCity.name.hi, state: u.homeCity.state });
    }
  }

  save(): void {
    const v = this.form.getRawValue();
    const city = this.homeCity.value;
    this.busy.set(true);
    this.errors.set({});
    this.api.updateMe({ name: v.name.trim(), phone: v.phone, language: v.language, homeCity: city && typeof city === 'object' ? city.id : null }).subscribe({
      next: (u) => {
        this.busy.set(false);
        this.auth.setUser(u);
        this.i18n.setLang(u.language);
        this.notify.success('profile.saved');
        if (this.next && this.next.startsWith('/') && u.profileComplete) this.router.navigateByUrl(this.next);
      },
      error: (e) => {
        this.busy.set(false);
        this.errors.set(this.notify.fieldErrors(e));
        this.notify.error(e);
      },
    });
  }

  logoutAll(): void {
    this.api.logoutAll().subscribe(() => {
      this.notify.success('profile.loggedOutAll');
      this.auth.logout();
    });
  }
}
