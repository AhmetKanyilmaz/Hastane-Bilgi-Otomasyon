import {
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import * as echarts from 'echarts/core';
import { BarChart, LineChart } from 'echarts/charts';
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsCoreOption } from 'echarts/core';

echarts.use([BarChart, LineChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer]);

@Component({
  selector: 'app-rapor-chart',
  standalone: true,
  template: `<div #chartHost class="chart-host" [style.height]="height()"></div>`,
  styles: [
    `
      :host {
        display: block;
        width: 100%;
      }
      .chart-host {
        width: 100%;
        min-height: 200px;
      }
    `,
  ],
})
export class RaporChartComponent {
  readonly option = input.required<EChartsCoreOption>();
  readonly height = input<string>('240px');

  private readonly hostRef = viewChild<ElementRef<HTMLDivElement>>('chartHost');
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  private chart: echarts.ECharts | null = null;
  private observer: ResizeObserver | null = null;

  constructor() {
    effect(() => {
      const opt = this.option();
      const el = this.hostRef()?.nativeElement;
      if (!el || !isPlatformBrowser(this.platformId)) return;

      if (!this.chart) {
        this.chart = echarts.init(el);
        if (typeof ResizeObserver !== 'undefined') {
          this.observer = new ResizeObserver(() => this.chart?.resize());
          this.observer.observe(el);
        }
      }
      this.chart.setOption(opt, true);
    });

    this.destroyRef.onDestroy(() => {
      this.observer?.disconnect();
      this.chart?.dispose();
      this.chart = null;
    });
  }
}
