import { MAP_REGIONS, MAP_VIEWBOX } from '../data/map-geometry';
import { REGIONS } from '../domain/regions';
import type { RegionId } from '../domain/types';
import { t } from '../i18n';
import { regionMapLabel, regionName } from '../i18n/content';
import { svgEl } from './dom';

let mapSeq = 0;

export interface RegionMapOptions {
  /** 강조할 권역. 없으면 여섯 권역을 모두 같은 밝기로 보여 준다. */
  highlight?: RegionId | null;
  showLabels?: boolean;
  className?: string;
  description?: string;
}

function makePatternChildren(pattern: string): SVGElement[] {
  switch (pattern) {
    case 'dots':
      return [svgEl('circle', { cx: 4, cy: 4, r: 1.5, fill: '#fff', 'fill-opacity': 0.38 })];
    case 'stripes':
      return [
        svgEl('path', {
          d: 'M-2 6 L6 -2 M2 10 L10 2',
          stroke: '#fff',
          'stroke-opacity': 0.36,
          'stroke-width': 1.7,
          fill: 'none',
        }),
      ];
    case 'waves':
      return [
        svgEl('path', {
          d: 'M0 4 Q 2 1.5 4 4 T 8 4 M0 8 Q 2 5.5 4 8 T 8 8',
          stroke: '#fff',
          'stroke-opacity': 0.36,
          'stroke-width': 1.2,
          fill: 'none',
        }),
      ];
    case 'zigzag':
      return [
        svgEl('path', {
          d: 'M0 6 L2 2 L4 6 L6 2 L8 6',
          stroke: '#fff',
          'stroke-opacity': 0.38,
          'stroke-width': 1.3,
          fill: 'none',
        }),
      ];
    case 'grid':
      return [
        svgEl('path', {
          d: 'M0 4 H8 M4 0 V8',
          stroke: '#fff',
          'stroke-opacity': 0.32,
          'stroke-width': 1.2,
        }),
      ];
    case 'diamonds':
    default:
      return [
        svgEl('path', {
          d: 'M4 0.5 L7.5 4 L4 7.5 L0.5 4 Z',
          stroke: '#fff',
          'stroke-opacity': 0.38,
          'stroke-width': 1,
          fill: 'none',
        }),
      ];
  }
}

/**
 * 자체 제작 학습용 단순화 세계 지도 SVG.
 * 정확한 국경이 아니라 6개 권역의 위치·색·무늬를 보여 주며, 접근 가능한 이름을 갖는다.
 */
export function createRegionMap(options: RegionMapOptions = {}): SVGSVGElement {
  const seq = ++mapSeq;
  const highlight = options.highlight ?? null;
  // 강조할 권역이 있으면 현재 언어의 권역 이름으로 설명을 만든다.
  const label =
    options.description ??
    (highlight
      ? t('map.altHighlight', { region: regionName(highlight) })
      : t('map.altDefault'));

  const svg = svgEl('svg', {
    viewBox: `0 0 ${MAP_VIEWBOX.width} ${MAP_VIEWBOX.height}`,
    class: `region-map ${options.className ?? ''}`.trim(),
    role: 'img',
    'aria-label': label,
    preserveAspectRatio: 'xMidYMid meet',
  });
  const title = svgEl('title');
  title.textContent = label;
  svg.appendChild(title);

  const defs = svgEl('defs');
  for (const region of REGIONS) {
    const pattern = svgEl('pattern', {
      id: `map-${seq}-${region.id}`,
      patternUnits: 'userSpaceOnUse',
      width: 8,
      height: 8,
    });
    for (const child of makePatternChildren(region.pattern)) pattern.appendChild(child);
    defs.appendChild(pattern);
  }
  svg.appendChild(defs);

  const group = svgEl('g', { class: 'map-shapes' });
  for (const region of REGIONS) {
    const geometry = MAP_REGIONS.find((item) => item.id === region.id);
    if (!geometry) continue;
    const stateClass = highlight ? (highlight === region.id ? ' is-highlight' : ' is-dim') : '';
    const regionGroup = svgEl('g', {
      class: `map-region${stateClass}`,
      'data-region': region.id,
    });
    regionGroup.appendChild(
      svgEl('path', {
        d: geometry.path,
        fill: region.color,
        'fill-rule': 'evenodd',
        class: 'map-region-shape',
      }),
    );
    for (const [cx, cy, r] of geometry.dots) {
      regionGroup.appendChild(
        svgEl('circle', { cx, cy, r, fill: region.color, class: 'map-region-shape' }),
      );
    }
    regionGroup.appendChild(
      svgEl('path', {
        d: geometry.path,
        fill: `url(#map-${seq}-${region.id})`,
        'fill-rule': 'evenodd',
        class: 'map-pattern',
      }),
    );
    for (const [cx, cy, r] of geometry.dots) {
      regionGroup.appendChild(
        svgEl('circle', { cx, cy, r, fill: `url(#map-${seq}-${region.id})`, class: 'map-pattern' }),
      );
    }
    if (options.showLabels !== false) {
      const text = svgEl('text', {
        x: geometry.label.x,
        y: geometry.label.y,
        class: 'map-label',
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
      });
      text.textContent = regionMapLabel(region.id);
      regionGroup.appendChild(text);
    }
    group.appendChild(regionGroup);
  }
  svg.appendChild(group);
  return svg;
}
