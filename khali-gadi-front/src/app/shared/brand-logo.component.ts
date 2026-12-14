import { Component, Input } from '@angular/core';

/** KhaliGaadi wordmark: truck mark + "Khali" (navy/white) + "Gaadi" (saffron) + खाली गाड़ी. */
@Component({
  selector: 'kg-logo',
  standalone: true,
  template: `
    <span class="logo" [class.light]="light">
      <svg class="mark" viewBox="0 0 512 512" aria-hidden="true">
        <rect width="512" height="512" rx="112" [attr.fill]="light ? '#ffffff' : '#14306b'" />
        <g fill="none" [attr.stroke]="light ? '#14306b' : '#ffffff'" stroke-width="30" stroke-linejoin="round" stroke-linecap="round">
          <path d="M88 176h200v152H88z" /><path d="M288 224h72l56 56v48H288z" />
        </g>
        <circle cx="156" cy="344" r="34" fill="#ff7a00" />
        <circle cx="364" cy="344" r="34" fill="#ff7a00" />
        <path d="M112 128h120" stroke="#ff7a00" stroke-width="26" stroke-linecap="round" />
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
}
