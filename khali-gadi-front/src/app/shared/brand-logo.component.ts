import { Component, Input } from '@angular/core';

/** KhaliGaadi wordmark: truck mark + "Khali" (navy/white) + "Gaadi" (saffron) + खाली गाड़ी. */
@Component({
  selector: 'kg-logo',
  standalone: true,
  template: `
    <span class="logo" [class.light]="light">
      <svg class="mark" viewBox="0 0 512 512" aria-hidden="true">
        <rect width="512" height="512" rx="112" [attr.fill]="bg" />
        <rect x="84" y="150" width="212" height="170" rx="14" fill="none" [attr.stroke]="fg" stroke-width="40" stroke-linejoin="round" />
        <path d="M316 196H384L444 262V340H316Z" [attr.fill]="fg" [attr.stroke]="fg" stroke-width="16" stroke-linejoin="round" />
        <path d="M342 222H374L410 262H342Z" [attr.fill]="bg" />
        <circle cx="160" cy="352" r="42" fill="#ff7a00" [attr.stroke]="bg" stroke-width="18" />
        <circle cx="372" cy="352" r="42" fill="#ff7a00" [attr.stroke]="bg" stroke-width="18" />
      </svg>
      <span class="words">
        <span class="name">Khali<span class="g">Gaadi</span></span>
        @if (subtitle) { <span class="hi">खाली गाड़ी</span> }
      </span>
    </span>
  `,
  styles: [`
    .logo { display: inline-flex; align-items: center; gap: 10px; color: #14306b; }
    .logo.light { color: #fff; }
    .mark { width: 34px; height: 34px; flex: 0 0 auto; }
    .words { display: flex; flex-direction: column; line-height: 1; }
    .name { font-weight: 800; font-size: 1.3rem; letter-spacing: -.03em; }
    .g { color: #ff7a00; }
    .hi { font-size: .68rem; font-weight: 600; opacity: .7; margin-top: 3px; letter-spacing: .02em; }
  `],
})
export class BrandLogoComponent {
  @Input() light = false;
  @Input() subtitle = true;
  get bg() { return this.light ? '#ffffff' : '#14306b'; }
  get fg() { return this.light ? '#14306b' : '#ffffff'; }
}
