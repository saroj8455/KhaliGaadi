import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { TPipe } from '../core/i18n/t.pipe';
import { ApiService } from '../core/services/api.service';
import { NotifyService } from '../core/services/notify.service';
import { ReportReason } from '../core/models';
import { addDays, toIsoDate, today } from '../core/util';

// ---------------- Confirm ----------------
@Component({
  standalone: true,
  imports: [MatDialogModule, MatButtonModule, TPipe],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    @if (data.message) { <mat-dialog-content><p class="mb-0">{{ data.message }}</p></mat-dialog-content> }
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>{{ 'common.cancel' | t }}</button>
      <button mat-flat-button [color]="data.danger ? 'warn' : 'primary'" [mat-dialog-close]="true">{{ data.confirm || ('common.confirm' | t) }}</button>
    </mat-dialog-actions>
  `,
})
export class ConfirmDialogComponent {
  readonly data = inject<{ title: string; message?: string; confirm?: string; danger?: boolean }>(MAT_DIALOG_DATA);
}

// ---------------- Report ----------------
@Component({
  standalone: true,
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, FormsModule, TPipe],
  template: `
    <h2 mat-dialog-title>{{ 'report.title' | t }}</h2>
    <mat-dialog-content>
      <mat-form-field appearance="outline" class="mt-2">
        <mat-label>{{ 'report.reason' | t }}</mat-label>
        <mat-select [(ngModel)]="reason">
          @for (r of reasons; track r) { <mat-option [value]="r">{{ 'reason.' + r | t }}</mat-option> }
        </mat-select>
      </mat-form-field>
      <mat-form-field appearance="outline">
        <mat-label>{{ 'report.details' | t }} ({{ 'common.optional' | t }})</mat-label>
        <textarea matInput rows="3" maxlength="500" [(ngModel)]="details"></textarea>
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>{{ 'common.cancel' | t }}</button>
      <button mat-flat-button color="warn" [disabled]="!reason || busy()" (click)="submit()">{{ 'report.submit' | t }}</button>
    </mat-dialog-actions>
  `,
})
export class ReportDialogComponent {
  readonly data = inject<{ targetType: 'user' | 'trip'; targetId: string }>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<ReportDialogComponent>);
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  readonly reasons: ReportReason[] = ['fraud', 'spam', 'wrong-info', 'abusive', 'prohibited-goods', 'other'];
  readonly busy = signal(false);
  reason: ReportReason | null = null;
  details = '';

  submit(): void {
    if (!this.reason) return;
    this.busy.set(true);
    this.api.report(this.data.targetType, this.data.targetId, this.reason, this.details).subscribe({
      next: () => {
        this.notify.success('report.sent');
        this.ref.close(true);
      },
      error: (e) => {
        this.busy.set(false);
        this.notify.error(e);
      },
    });
  }
}

// ---------------- Review ----------------
@Component({
  standalone: true,
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatIconModule, FormsModule, TPipe],
  template: `
    <h2 mat-dialog-title>{{ 'review.title' | t: { name: data.name } }}</h2>
    <mat-dialog-content>
      <div class="d-flex justify-content-center gap-1 my-3">
        @for (s of [1, 2, 3, 4, 5]; track s) {
          <button type="button" class="star" (click)="rating = s" [attr.aria-label]="s + ' stars'">
            <span class="material-icons">{{ s <= rating ? 'star' : 'star_border' }}</span>
          </button>
        }
      </div>
      <mat-form-field appearance="outline">
        <mat-label>{{ 'review.text' | t }} ({{ 'common.optional' | t }})</mat-label>
        <textarea matInput rows="3" maxlength="300" [(ngModel)]="text"></textarea>
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>{{ 'common.cancel' | t }}</button>
      <button mat-flat-button color="primary" [disabled]="!rating || busy()" (click)="submit()">{{ 'review.submit' | t }}</button>
    </mat-dialog-actions>
  `,
  styles: [`.star { border: 0; background: none; cursor: pointer; color: #f5a524; padding: 2px; } .star .material-icons { font-size: 38px; }`],
})
export class ReviewDialogComponent {
  readonly data = inject<{ enquiryId: string; name: string }>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<ReviewDialogComponent>);
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  readonly busy = signal(false);
  rating = 0;
  text = '';

  submit(): void {
    this.busy.set(true);
    this.api.review(this.data.enquiryId, this.rating, this.text).subscribe({
      next: () => {
        this.notify.success('enq.rated');
        this.ref.close(true);
      },
      error: (e) => {
        this.busy.set(false);
        this.notify.error(e);
      },
    });
  }
}

// ---------------- Pick a date ----------------
@Component({
  standalone: true,
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatDatepickerModule, FormsModule, TPipe],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content>
      <mat-form-field appearance="outline" class="mt-2">
        <mat-label>{{ data.label }}</mat-label>
        <input matInput [matDatepicker]="dp" [(ngModel)]="date" [min]="min" [max]="max" readonly (click)="dp.open()" />
        <mat-datepicker-toggle matIconSuffix [for]="dp" />
        <mat-datepicker #dp touchUi="false" />
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>{{ 'common.cancel' | t }}</button>
      <button mat-flat-button color="primary" [disabled]="!date" [mat-dialog-close]="iso()">{{ 'common.confirm' | t }}</button>
    </mat-dialog-actions>
  `,
})
export class DateDialogComponent {
  readonly data = inject<{ title: string; label: string }>(MAT_DIALOG_DATA);
  readonly min = today();
  readonly max = addDays(today(), 60);
  date: Date | null = addDays(today(), 1);
  iso(): string | undefined {
    return toIsoDate(this.date);
  }
}
