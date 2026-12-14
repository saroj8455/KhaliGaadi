import { Component, Input, computed, signal } from '@angular/core';
import { GoodsType, PassengerType, VehicleType } from '../core/models';

interface Art {
  cargo: { x: number; w: number; h: number; kind: 'open' | 'box' | 'container' | 'flat' };
  cab: { x: number; w: number; h: number };
  wheels: number[];
}

/** Side-view shape of each vehicle type, on a 240×140 canvas (ground at y=122, chassis top at y=98). */
const ARTS: Record<GoodsType, Art> = {
  'mini-truck': { cargo: { x: 66, w: 98, h: 30, kind: 'open' }, cab: { x: 164, w: 46, h: 50 }, wheels: [92, 188] },
  pickup: { cargo: { x: 46, w: 98, h: 26, kind: 'open' }, cab: { x: 144, w: 68, h: 46 }, wheels: [78, 190] },
  tempo: { cargo: { x: 36, w: 132, h: 60, kind: 'box' }, cab: { x: 168, w: 48, h: 58 }, wheels: [70, 194] },
  truck: { cargo: { x: 16, w: 160, h: 44, kind: 'open' }, cab: { x: 176, w: 48, h: 62 }, wheels: [42, 70, 202] },
  trailer: { cargo: { x: 6, w: 170, h: 12, kind: 'flat' }, cab: { x: 176, w: 50, h: 64 }, wheels: [28, 54, 180, 206] },
  container: { cargo: { x: 12, w: 164, h: 70, kind: 'container' }, cab: { x: 176, w: 48, h: 62 }, wheels: [38, 64, 202] },
};

/** Car side view: body from x to x+w (y 76–106), glasshouse from r1 to r2 at height h above the body. */
interface CarArt { x: number; w: number; r1: number; r2: number; h: number; wheels: [number, number] }
const CARS: Record<PassengerType, CarArt> = {
  hatchback: { x: 40, w: 160, r1: 70, r2: 170, h: 30, wheels: [74, 168] },
  sedan: { x: 22, w: 196, r1: 70, r2: 168, h: 28, wheels: [62, 180] },
  suv: { x: 22, w: 196, r1: 46, r2: 186, h: 36, wheels: [62, 182] },
  van: { x: 14, w: 212, r1: 24, r2: 196, h: 44, wheels: [52, 190] },
};

/** Brand-style illustration of a vehicle type, shown when the owner has not added photos yet. */
@Component({
  selector: 'kg-vehicle-art',
  standalone: true,
  template: `
    <svg viewBox="0 0 240 140" role="img" [attr.aria-label]="label">
      <rect x="0" y="0" width="240" height="140" rx="14" fill="#eef2f9" />
      <line x1="8" y1="122" x2="232" y2="122" stroke="#c9d3e6" stroke-width="2" stroke-dasharray="6 6" />
      @if (car(); as c) {
        <path [attr.d]="carBody()" fill="#14306b" />
        <path [attr.d]="carGlass()" fill="#bcd2f5" stroke="#14306b" stroke-width="5" stroke-linejoin="round" />
        <line [attr.x1]="(c.r1 + c.r2) / 2" [attr.y1]="78 - c.h + 4" [attr.x2]="(c.r1 + c.r2) / 2" y2="78" stroke="#14306b" stroke-width="4" />
        <rect [attr.x]="c.x + 8" y="86" [attr.width]="c.w - 16" height="5" rx="2.5" fill="#ff7a00" />
        @for (x of c.wheels; track x) {
          <circle [attr.cx]="x" cy="110" r="13" fill="#1f2937" />
          <circle [attr.cx]="x" cy="110" r="5" fill="#cbd5e1" />
        }
      }
      @if (car() ? null : art(); as a) {
        <!-- cargo -->
        @switch (a.cargo.kind) {
          @case ('open') {
            <rect [attr.x]="a.cargo.x" [attr.y]="98 - a.cargo.h" [attr.width]="a.cargo.w" [attr.height]="a.cargo.h" rx="3" fill="#fff3e5" stroke="#ff7a00" stroke-width="3" />
            <line [attr.x1]="a.cargo.x" [attr.y1]="98 - a.cargo.h / 2" [attr.x2]="a.cargo.x + a.cargo.w" [attr.y2]="98 - a.cargo.h / 2" stroke="#ffb066" stroke-width="2" />
          }
          @case ('box') {
            <rect [attr.x]="a.cargo.x" [attr.y]="98 - a.cargo.h" [attr.width]="a.cargo.w" [attr.height]="a.cargo.h" rx="4" fill="#ffffff" stroke="#14306b" stroke-width="3" />
            <rect [attr.x]="a.cargo.x + 10" [attr.y]="98 - a.cargo.h + 10" [attr.width]="a.cargo.w - 20" height="8" rx="4" fill="#ff7a00" />
          }
          @case ('container') {
            <rect [attr.x]="a.cargo.x" [attr.y]="98 - a.cargo.h" [attr.width]="a.cargo.w" [attr.height]="a.cargo.h" rx="3" fill="#ff7a00" />
            @for (i of ribs(); track i) {
              <line [attr.x1]="a.cargo.x + i" [attr.y1]="98 - a.cargo.h + 6" [attr.x2]="a.cargo.x + i" y2="92" stroke="#ffffff" stroke-opacity=".45" stroke-width="3" />
            }
          }
          @case ('flat') {
            <rect [attr.x]="a.cargo.x" [attr.y]="98 - a.cargo.h" [attr.width]="a.cargo.w" [attr.height]="a.cargo.h" rx="2" fill="#ff7a00" />
          }
        }
        <!-- chassis -->
        <rect [attr.x]="a.cargo.x" y="96" [attr.width]="a.cab.x + a.cab.w - a.cargo.x" height="8" rx="3" fill="#0f2350" />
        <!-- cab with sloped windscreen and window -->
        <path [attr.d]="cabPath()" fill="#14306b" />
        <path [attr.d]="windowPath()" fill="#bcd2f5" />
        <!-- wheels -->
        @for (x of a.wheels; track x) {
          <circle [attr.cx]="x" cy="110" r="13" fill="#1f2937" />
          <circle [attr.cx]="x" cy="110" r="5" fill="#cbd5e1" />
        }
      }
    </svg>
  `,
  styles: [`:host { display: block; } svg { display: block; width: 100%; height: auto; }`],
})
export class VehicleArtComponent {
  private readonly typeSig = signal<VehicleType>('tempo');
  @Input() set type(v: VehicleType) { this.typeSig.set(v); }
  @Input() label = '';

  readonly car = computed(() => CARS[this.typeSig() as PassengerType] ?? null);
  readonly art = computed(() => ARTS[this.typeSig() as GoodsType] ?? ARTS.tempo);
  readonly carBody = computed(() => {
    const c = this.car();
    if (!c) return '';
    const r = c.x + c.w;
    return `M${c.x + 6} 106 Q${c.x} 106 ${c.x} 100 V86 Q${c.x} 78 ${c.x + 10} 78 H${r - 12} Q${r} 78 ${r} 88 V100 Q${r} 106 ${r - 6} 106 Z`;
  });
  readonly carGlass = computed(() => {
    const c = this.car();
    if (!c) return '';
    const top = 78 - c.h;
    // Sloped windscreen (front = right), steeper rear.
    return `M${c.r1} 80 L${c.r1 + 14} ${top + 4} Q${c.r1 + 16} ${top} ${c.r1 + 22} ${top} H${c.r2 - 30} L${c.r2} 80 Z`;
  });
  readonly ribs = computed(() => {
    const w = this.art().cargo.w;
    return Array.from({ length: Math.floor(w / 14) - 1 }, (_, i) => (i + 1) * 14);
  });
  readonly cabPath = computed(() => {
    const { x, w, h } = this.art().cab;
    const top = 102 - h;
    return `M${x} 102 V${top + 4} Q${x} ${top} ${x + 4} ${top} H${x + w * 0.55} L${x + w} ${top + h * 0.45} V102 Z`;
  });
  readonly windowPath = computed(() => {
    const { x, w, h } = this.art().cab;
    const top = 102 - h;
    return `M${x + w * 0.4} ${top + 7} H${x + w * 0.53} L${x + w - 6} ${top + h * 0.45 + 2} H${x + w * 0.4} Z`;
  });
}
