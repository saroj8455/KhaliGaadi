import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { filter } from 'rxjs';
import { AuthService } from './core/services/auth.service';
import { ApiService } from './core/services/api.service';
import { I18nService } from './core/i18n/i18n.service';
import { TPipe } from './core/i18n/t.pipe';
import { BrandLogoComponent } from './shared/brand-logo.component';
import { GlobalLoaderComponent } from './shared/global-loader.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatToolbarModule, MatButtonModule, MatIconModule, MatMenuModule, MatDividerModule, TPipe, BrandLogoComponent, GlobalLoaderComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  readonly year = new Date().getFullYear();

  constructor() {
    const sw = inject(SwUpdate);
    const snack = inject(MatSnackBar);
    if (sw.isEnabled) {
      sw.versionUpdates.pipe(filter((e) => e.type === 'VERSION_READY')).subscribe(() => {
        snack
          .open(this.i18n.t('update.available'), this.i18n.t('update.reload'), { duration: 0 })
          .onAction()
          .subscribe(() => document.location.reload());
      });
    }
  }

  toggleLang(): void {
    const next = this.i18n.lang() === 'en' ? 'hi' : 'en';
    this.i18n.setLang(next);
    if (this.auth.isLoggedIn()) this.api.updateMe({ language: next }).subscribe({ next: (u) => this.auth.setUser(u), error: () => undefined });
  }

  initials(): string {
    const n = this.auth.user()?.name || this.auth.user()?.email || '?';
    return n.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');
  }

  logout(): void {
    this.auth.logout();
  }

  goPost(): void {
    this.router.navigateByUrl('/post');
  }
}
