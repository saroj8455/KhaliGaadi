import { Component, Input, OnDestroy, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MATERIAL } from '../../shared/material';
import { AuthService } from '../../core/services/auth.service';
import { NotifyService } from '../../core/services/notify.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { BrandLogoComponent } from '../../shared/brand-logo.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, ...MATERIAL, TPipe, BrandLogoComponent],
  template: `
    <div class="container kg-page d-flex justify-content-center">
      <div class="kg-card login-card">
        <div class="text-center mb-4"><kg-logo /></div>
        @if (step() === 'email') {
          <h1 class="kg-page-title text-center">{{ 'login.title' | t }}</h1>
          <p class="kg-muted text-center mb-4">{{ 'login.sub' | t }}</p>
          <form (submit)="$event.preventDefault(); send()">
            <mat-form-field appearance="outline">
              <mat-label>{{ 'login.email' | t }}</mat-label>
              <mat-icon matPrefix class="me-1 kg-muted">mail</mat-icon>
              <input matInput type="email" [formControl]="email" autocomplete="email" inputmode="email" autofocus />
              @if (error()) { <mat-hint class="text-danger">{{ error() }}</mat-hint> }
            </mat-form-field>
            <button mat-flat-button color="primary" class="w-100 big" type="submit" [disabled]="email.invalid || busy()">
              @if (busy()) { <mat-spinner diameter="20" class="d-inline-block me-2" /> }
              {{ 'login.sendCode' | t }}
            </button>
          </form>
        } @else {
          <h1 class="kg-page-title text-center">{{ 'login.code' | t }}</h1>
          <p class="kg-muted text-center mb-4">{{ 'login.codeSent' | t: { email: email.value } }}</p>
          <form (submit)="$event.preventDefault(); verify()">
            <mat-form-field appearance="outline" class="kg-otp-input">
              <input matInput [formControl]="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••" (input)="autoSubmit()" />
              @if (error()) { <mat-hint class="text-danger">{{ error() }}</mat-hint> }
            </mat-form-field>
            <button mat-flat-button color="primary" class="w-100 big" type="submit" [disabled]="code.invalid || busy()">{{ 'login.verify' | t }}</button>
          </form>
          <div class="d-flex justify-content-between align-items-center mt-3">
            <button mat-button (click)="reset()">{{ 'login.changeEmail' | t }}</button>
            @if (cooldown() > 0) {
              <span class="kg-small kg-muted">{{ 'login.resendIn' | t: { s: cooldown() } }}</span>
            } @else {
              <button mat-button color="primary" (click)="send()" [disabled]="busy()">{{ 'login.resend' | t }}</button>
            }
          </div>
          <p class="kg-xs kg-muted text-center mt-3 mb-0">{{ 'login.checkSpam' | t }}</p>
        }
        <p class="kg-xs kg-muted text-center mt-4 mb-0">
          <a routerLink="/legal/terms">{{ 'login.terms' | t }}</a>
        </p>
      </div>
    </div>
  `,
  styles: [`
    .login-card { width: 100%; max-width: 440px; padding: 32px 24px; margin-top: 24px; }
    .big { height: 50px; font-size: 1rem; }
  `],
})
export class LoginComponent implements OnDestroy {
  @Input() returnUrl?: string;
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotifyService);
  private readonly router = inject(Router);

  readonly step = signal<'email' | 'code'>('email');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly cooldown = signal(0);
  readonly email = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] });
  readonly code = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^\d{6}$/)] });
  private timer?: ReturnType<typeof setInterval>;

  send(): void {
    if (this.email.invalid) return;
    this.busy.set(true);
    this.error.set('');
    this.auth.requestOtp(this.email.value.trim().toLowerCase()).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.step.set('code');
        this.code.reset();
        this.startCooldown(r.resendInSec);
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(this.notify.message(e));
        const retry = e?.error?.details?.retryAfterSec;
        if (retry) (this.step.set('code'), this.startCooldown(retry));
      },
    });
  }

  autoSubmit(): void {
    const v = this.code.value.replace(/\D/g, '').slice(0, 6);
    if (v !== this.code.value) this.code.setValue(v);
    if (v.length === 6 && !this.busy()) this.verify();
  }

  verify(): void {
    if (this.code.invalid) return;
    this.busy.set(true);
    this.error.set('');
    this.auth.verifyOtp(this.email.value.trim().toLowerCase(), this.code.value).subscribe({
      next: (user) => {
        this.notify.success('login.welcome');
        const target = this.returnUrl && this.returnUrl.startsWith('/') ? this.returnUrl : '/';
        if (!user.profileComplete) this.router.navigate(['/profile'], { queryParams: { next: target } });
        else this.router.navigateByUrl(target);
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(this.notify.message(e));
      },
    });
  }

  reset(): void {
    this.step.set('email');
    this.error.set('');
  }

  private startCooldown(sec: number): void {
    clearInterval(this.timer);
    this.cooldown.set(sec);
    this.timer = setInterval(() => {
      this.cooldown.update((s) => s - 1);
      if (this.cooldown() <= 0) clearInterval(this.timer);
    }, 1000);
  }

  ngOnDestroy(): void {
    clearInterval(this.timer);
  }
}
