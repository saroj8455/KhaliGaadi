import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { LoadingService } from '../core/services/loading.service';
import { TPipe } from '../core/i18n/t.pipe';

/** Central KhaliGaadi loader shown while API calls are in flight (after a short delay), with slow-network messages. */
@Component({
  selector: 'kg-global-loader',
  standalone: true,
  imports: [MatButtonModule, TPipe],
  template: `
    @if (loading.visible()) {
      <div class="overlay" role="alert" aria-live="assertive" aria-busy="true">
        <div class="card">
          <div class="badge" aria-hidden="true">
            <span class="track"></span>
            <span class="arc"></span>
            <img src="assets/icons/icon.svg" alt="" width="54" height="54" />
          </div>
          @switch (loading.stage()) {
            @case ('normal') { <p class="msg">{{ 'loader.wait' | t }}</p> }
            @case ('slow') {
              <p class="msg">{{ 'loader.slow' | t }}</p>
              <p class="sub">{{ 'loader.slowSub' | t }}</p>
            }
            @case ('verySlow') {
              <p class="msg">{{ 'loader.verySlow' | t }}</p>
              <p class="sub">{{ 'loader.verySlowSub' | t }}</p>
              <button mat-stroked-button type="button" class="cancel" (click)="loading.cancelAll()">{{ 'common.cancel' | t }}</button>
            }
          }
        </div>
      </div>
    }
  `,
  styles: [`
    .overlay { position: fixed; inset: 0; z-index: 900; display: grid; place-items: center;
               background: rgba(245, 247, 251, .6); backdrop-filter: blur(3px); animation: fade .2s ease-out; }
    .card { background: var(--kg-surface); border-radius: 22px; padding: 26px 32px 22px; min-width: 220px;
            max-width: min(300px, calc(100vw - 48px)); text-align: center; border: 1px solid var(--kg-border);
            box-shadow: 0 20px 50px rgba(20, 48, 107, .18); animation: pop .25s ease-out; }
    /* Logo in a soft saffron disc with a CSS ring around it: one box, everything centred. */
    .badge { position: relative; width: 92px; height: 92px; margin: 0 auto 16px; display: flex;
             align-items: center; justify-content: center; border-radius: 50%; background: var(--kg-saffron-soft); }
    .badge img { display: block; width: 54px; height: 54px; animation: breathe 1.8s ease-in-out infinite; }
    .track, .arc { position: absolute; inset: 0; border-radius: 50%; border: 3px solid transparent; box-sizing: border-box; }
    .track { border-color: rgba(20, 48, 107, .12); }
    .arc { border-top-color: var(--kg-saffron); border-right-color: var(--kg-navy); animation: spin .9s linear infinite; }
    .msg { margin: 0; font-weight: 700; color: var(--kg-navy); letter-spacing: -.01em; }
    .sub { margin: 6px 0 0; font-size: .84rem; line-height: 1.45; color: var(--kg-muted); }
    .cancel { margin-top: 14px; border-radius: 20px; }
    @keyframes fade { from { opacity: 0; } }
    @keyframes pop { from { opacity: 0; transform: scale(.94); } }
    @keyframes breathe { 50% { transform: scale(.94); opacity: .85; } }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .badge img { animation: none; } .arc { animation-duration: 2.4s; } }
  `],
})
export class GlobalLoaderComponent {
  readonly loading = inject(LoadingService);
}
