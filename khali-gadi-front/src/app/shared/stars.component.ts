import { Component, Input } from '@angular/core';

@Component({
  selector: 'kg-stars',
  standalone: true,
  template: `
    @if (count > 0) {
      <span class="kg-stars" [attr.aria-label]="avg + ' out of 5'">
        <span class="material-icons">star</span>
        <b class="ms-1" style="color: var(--kg-text)">{{ avg.toFixed(1) }}</b>
        <span class="kg-muted ms-1">({{ count }})</span>
      </span>
    } @else if (showNew) {
      <span class="kg-pill muted">{{ newLabel }}</span>
    }
  `,
})
export class StarsComponent {
  @Input() avg = 0;
  @Input() count = 0;
  @Input() showNew = true;
  @Input() newLabel = 'New';
}
