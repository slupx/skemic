import type {
  CanvasEdge,
  CanvasNode,
  CanvasStateDTO,
  ErdNodeData,
  FrameNodeData,
  ShapeNodeData,
  StickyNodeData,
  TextNodeData,
} from './canvas.js';

export type SvgTheme = 'light' | 'dark';

const FONT_STACK =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "DejaVu Sans", Helvetica, Arial, sans-serif';

const SHAPE_PALETTE = [
  { fill: '#FFFFFF', stroke: '#D4D4D8', darkFill: '#18181D', darkStroke: '#3A3A44' },
  { fill: '#FFF1F2', stroke: '#FDA4AF', darkFill: '#3B1923', darkStroke: '#9F3A56' },
  { fill: '#FEF3C7', stroke: '#FCD34D', darkFill: '#362912', darkStroke: '#9A7426' },
  { fill: '#DCFCE7', stroke: '#86EFAC', darkFill: '#153322', darkStroke: '#2E7D52' },
  { fill: '#E0F2FE', stroke: '#7DD3FC', darkFill: '#142B3E', darkStroke: '#2F6E9E' },
  { fill: '#F3E8FF', stroke: '#D8B4FE', darkFill: '#2B1E3E', darkStroke: '#744DA9' },
];

const STICKY_PALETTE = [
  { light: '#FEF3C7', dark: '#3A2E14', darkBorder: '#6B5422' },
  { light: '#FFE4E6', dark: '#3D1C24', darkBorder: '#753345' },
  { light: '#DCFCE7', dark: '#173322', darkBorder: '#2C6342' },
  { light: '#E0F2FE', dark: '#162C40', darkBorder: '#2A567C' },
  { light: '#F3E8FF', dark: '#2D1E40', darkBorder: '#583B7D' },
];

const ERD_HEADER_HEIGHT = 36;
const ERD_ROW_HEIGHT = 28;
const ERD_BODY_PAD_Y = 4;

export function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getNodeBounds(n: CanvasNode): { x: number; y: number; w: number; h: number } {
  const x = n.position.x;
  const y = n.position.y;
  if (n.type === 'erd') {
    const erd = n.data as ErdNodeData;
    const w = n.width ?? 200;
    const h = ERD_HEADER_HEIGHT + ERD_BODY_PAD_Y * 2 + Math.max(1, erd.columns.length) * ERD_ROW_HEIGHT;
    return { x, y, w, h };
  }
  if (n.type === 'frame') {
    return { x, y, w: n.width ?? 560, h: n.height ?? 380 };
  }
  if (n.type === 'sticky') {
    return { x, y, w: n.width ?? 200, h: n.height ?? 150 };
  }
  if (n.type === 'text') {
    return { x, y, w: n.width ?? 200, h: n.height ?? 48 };
  }
  return { x, y, w: n.width ?? 160, h: n.height ?? 84 };
}

function wrapLines(text: string, maxCharsPerLine: number): string[] {
  const limit = Math.max(8, Math.floor(maxCharsPerLine));
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (para.length === 0) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= limit) {
        current = `${current} ${word}`;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function buildRoundedPolylinePath(points: [number, number][], radius = 10): string {
  if (points.length < 2) return '';
  let d = `M ${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;

  for (let i = 1; i < points.length - 1; i += 1) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const [x2, y2] = points[i + 1];

    const dx1 = x1 - x0;
    const dy1 = y1 - y0;
    const len1 = Math.hypot(dx1, dy1);
    const dx2 = x2 - x1;
    const dy2 = y2 - y1;
    const len2 = Math.hypot(dx2, dy2);

    if (len1 === 0 || len2 === 0) continue;

    const r = Math.min(radius, len1 / 2, len2 / 2);
    const startX = x1 - (dx1 / len1) * r;
    const startY = y1 - (dy1 / len1) * r;
    const endX = x1 + (dx2 / len2) * r;
    const endY = y1 + (dy2 / len2) * r;

    d += ` L ${startX.toFixed(1)} ${startY.toFixed(1)} Q ${x1.toFixed(1)} ${y1.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`;
  }

  const last = points[points.length - 1];
  d += ` L ${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
  return d;
}

function getErdColumnY(node: CanvasNode, handleId?: string | null): number {
  const erd = node.data as ErdNodeData;
  const colId = handleId ? handleId.replace(/-(left|right)$/, '') : '';
  const idx = erd.columns.findIndex((c) => c.id === colId);
  const rowIndex = idx >= 0 ? idx : 0;
  return (
    node.position.y +
    ERD_HEADER_HEIGHT +
    ERD_BODY_PAD_Y +
    rowIndex * ERD_ROW_HEIGHT +
    ERD_ROW_HEIGHT / 2
  );
}

function getHandleAnchor(
  node: CanvasNode,
  handleId?: string | null,
): { x: number; y: number; side: 'top' | 'right' | 'bottom' | 'left' } {
  const b = getNodeBounds(node);
  if (node.type === 'erd') {
    const y = getErdColumnY(node, handleId);
    const isLeft = handleId?.endsWith('-left');
    return { x: isLeft ? b.x : b.x + b.w, y, side: isLeft ? 'left' : 'right' };
  }
  switch (handleId) {
    case 'top':
      return { x: b.x + b.w / 2, y: b.y, side: 'top' };
    case 'bottom':
      return { x: b.x + b.w / 2, y: b.y + b.h, side: 'bottom' };
    case 'left':
      return { x: b.x, y: b.y + b.h / 2, side: 'left' };
    default:
      return { x: b.x + b.w, y: b.y + b.h / 2, side: 'right' };
  }
}

function renderEdgeSvg(
  edge: CanvasEdge,
  nodeMap: Map<string, CanvasNode>,
  offsetX: number,
  offsetY: number,
  theme: SvgTheme,
): string {
  const src = nodeMap.get(edge.source);
  const tgt = nodeMap.get(edge.target);
  if (!src || !tgt) return '';

  const stroke = theme === 'dark' ? '#52525E' : '#B8B8C2';
  const styleType = edge.styleType ?? 'bezier';

  if (src.type === 'erd' && tgt.type === 'erd') {
    const a = getNodeBounds(src);
    const b = getNodeBounds(tgt);
    const sy = getErdColumnY(src, edge.sourceHandle) - offsetY;
    const ty = getErdColumnY(tgt, edge.targetHandle) - offsetY;

    const aLeft = a.x - offsetX;
    const aRight = a.x + a.w - offsetX;
    const bLeft = b.x - offsetX;
    const bRight = b.x + b.w - offsetX;

    let points: [number, number][];
    const stub = 22;

    if (aRight + 16 <= bLeft) {
      const midX = (aRight + bLeft) / 2;
      points = [
        [aRight, sy],
        [midX, sy],
        [midX, ty],
        [bLeft, ty],
      ];
    } else if (bRight + 16 <= aLeft) {
      const midX = (aLeft + bRight) / 2;
      points = [
        [aLeft, sy],
        [midX, sy],
        [midX, ty],
        [bRight, ty],
      ];
    } else {
      const rightDiff = Math.abs(aRight - bRight);
      const leftDiff = Math.abs(aLeft - bLeft);
      if (rightDiff <= leftDiff) {
        const outerX = Math.max(aRight, bRight) + stub;
        points = [
          [aRight, sy],
          [outerX, sy],
          [outerX, ty],
          [bRight, ty],
        ];
      } else {
        const outerX = Math.min(aLeft, bLeft) - stub;
        points = [
          [aLeft, sy],
          [outerX, sy],
          [outerX, ty],
          [bLeft, ty],
        ];
      }
    }

    const path = buildRoundedPolylinePath(points, 10);
    return `<path d="${path}" fill="none" stroke="${stroke}" stroke-width="1.75" stroke-linecap="round"/>`;
  }

  // General figure connection (cubic bezier + optional open chevron arrowhead)
  const s = getHandleAnchor(src, edge.sourceHandle);
  const t = getHandleAnchor(tgt, edge.targetHandle);
  const sx = s.x - offsetX;
  const sy = s.y - offsetY;
  const tx = t.x - offsetX;
  const ty = t.y - offsetY;

  const dist = Math.max(40, Math.hypot(tx - sx, ty - sy) * 0.35);
  const cp = (x: number, y: number, side: 'top' | 'right' | 'bottom' | 'left'): [number, number] => {
    if (side === 'left') return [x - dist, y];
    if (side === 'right') return [x + dist, y];
    if (side === 'top') return [x, y - dist];
    return [x, y + dist];
  };

  const [c1x, c1y] = cp(sx, sy, s.side);
  const [c2x, c2y] = cp(tx, ty, t.side);
  const d = `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${tx.toFixed(1)} ${ty.toFixed(1)}`;
  const hasArrow = styleType === 'arrow' || styleType === 'dashed';
  const dashAttr = styleType === 'dashed' ? ' stroke-dasharray="6 5"' : '';
  const markerAttr = hasArrow ? ' marker-end="url(#skemic-chevron)"' : '';

  return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="1.75" stroke-linecap="round"${dashAttr}${markerAttr}/>`;
}

function renderErdNodeSvg(
  node: CanvasNode,
  offsetX: number,
  offsetY: number,
  theme: SvgTheme,
): string {
  const erd = node.data as ErdNodeData;
  const b = getNodeBounds(node);
  const x = b.x - offsetX;
  const y = b.y - offsetY;
  const isDark = theme === 'dark';

  const cardFill = isDark ? '#18181D' : '#FFFFFF';
  const cardStroke = isDark ? '#2E2E36' : '#E4E4E7';
  const divider = isDark ? '#27272F' : '#EAEAEF';
  const titleColor = isDark ? '#F4F4F6' : '#171717';
  const colColor = isDark ? '#E4E4E7' : '#262626';
  const typeColor = isDark ? '#71717A' : '#A1A1AA';

  const parts: string[] = [
    `<g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})" filter="url(#card-shadow)">`,
    `<rect x="0" y="0" width="${b.w}" height="${b.h}" rx="12" fill="${cardFill}" stroke="${cardStroke}" stroke-width="1.2"/>`,
    `<line x1="0" y1="${ERD_HEADER_HEIGHT}" x2="${b.w}" y2="${ERD_HEADER_HEIGHT}" stroke="${divider}" stroke-width="1"/>`,
    `<text x="12" y="23" font-family="${escapeXml(FONT_STACK)}" font-size="14" font-weight="700" fill="${titleColor}">${escapeXml(erd.tableName)}</text>`,
  ];

  erd.columns.forEach((col, i) => {
    const rowTop = ERD_HEADER_HEIGHT + ERD_BODY_PAD_Y + i * ERD_ROW_HEIGHT;
    const textY = rowTop + 18;
    let nameX = 12;

    if (col.isPrimaryKey || col.isForeignKey) {
      const badgeText = col.isPrimaryKey ? 'PK' : 'FK';
      const badgeBg = col.isPrimaryKey
        ? isDark
          ? '#451A03'
          : '#FEF3C7'
        : isDark
          ? '#082F49'
          : '#E0F2FE';
      const badgeFg = col.isPrimaryKey
        ? isDark
          ? '#FBBF24'
          : '#B45309'
        : isDark
          ? '#38BDF8'
          : '#0369A1';
      parts.push(
        `<rect x="12" y="${rowTop + 7}" width="21" height="14" rx="4" fill="${badgeBg}"/>`,
        `<text x="22.5" y="${rowTop + 17}" text-anchor="middle" font-family="${escapeXml(FONT_STACK)}" font-size="9" font-weight="700" fill="${badgeFg}">${badgeText}</text>`,
      );
      nameX = 39;
    }

    parts.push(
      `<text x="${nameX}" y="${textY}" font-family="${escapeXml(FONT_STACK)}" font-size="13" font-weight="500" fill="${colColor}">${escapeXml(col.name)}</text>`,
      `<text x="${b.w - 12}" y="${textY}" text-anchor="end" font-family="${escapeXml(FONT_STACK)}" font-size="13" fill="${typeColor}">${escapeXml(col.type)}</text>`,
    );
  });

  parts.push('</g>');
  return parts.join('');
}

function renderShapeNodeSvg(
  node: CanvasNode,
  offsetX: number,
  offsetY: number,
  theme: SvgTheme,
): string {
  const shape = node.data as ShapeNodeData;
  const b = getNodeBounds(node);
  const x = b.x - offsetX;
  const y = b.y - offsetY;
  const isDark = theme === 'dark';

  const matched = SHAPE_PALETTE.find((c) => c.fill.toUpperCase() === shape.fill.toUpperCase());
  const fill = isDark ? (matched?.darkFill ?? '#18181D') : shape.fill;
  const stroke = isDark ? (matched?.darkStroke ?? '#3A3A44') : shape.stroke;
  const textColor = isDark ? '#F4F4F6' : '#262626';

  let geom: string;
  if (shape.kind === 'rhombus') {
    const pts = `${b.w / 2},1 ${b.w - 1},${b.h / 2} ${b.w / 2},${b.h - 1} 1,${b.h / 2}`;
    geom = `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="1.75"/>`;
  } else if (shape.kind === 'ellipse') {
    geom = `<ellipse cx="${b.w / 2}" cy="${b.h / 2}" rx="${b.w / 2 - 1}" ry="${b.h / 2 - 1}" fill="${fill}" stroke="${stroke}" stroke-width="1.75"/>`;
  } else {
    const rx = shape.kind === 'rounded' ? 16 : 3;
    geom = `<rect x="1" y="1" width="${b.w - 2}" height="${b.h - 2}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="1.75"/>`;
  }

  return `<g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})">${geom}<text x="${b.w / 2}" y="${b.h / 2 + 5}" text-anchor="middle" font-family="${escapeXml(FONT_STACK)}" font-size="14" font-weight="500" fill="${textColor}">${escapeXml(shape.label)}</text></g>`;
}

function renderStickyNodeSvg(
  node: CanvasNode,
  offsetX: number,
  offsetY: number,
  theme: SvgTheme,
): string {
  const sticky = node.data as StickyNodeData;
  const b = getNodeBounds(node);
  const x = b.x - offsetX;
  const y = b.y - offsetY;
  const isDark = theme === 'dark';

  const matched = STICKY_PALETTE.find((c) => c.light.toUpperCase() === sticky.color.toUpperCase());
  const bg = isDark ? (matched?.dark ?? '#3A2E14') : sticky.color;
  const border = isDark ? (matched?.darkBorder ?? '#6B5422') : 'rgba(0,0,0,0.08)';
  const textColor = isDark ? '#F4F4F6' : '#262626';

  const lines = wrapLines(sticky.text || '', (b.w - 28) / 7.5);
  const tspans = lines
    .slice(0, Math.max(1, Math.floor((b.h - 24) / 20)))
    .map(
      (line, idx) =>
        `<tspan x="14" dy="${idx === 0 ? 0 : 20}">${escapeXml(line)}</tspan>`,
    )
    .join('');

  return `<g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})" filter="url(#card-shadow)"><rect x="0" y="0" width="${b.w}" height="${b.h}" fill="${bg}" stroke="${border}" stroke-width="1"/><text x="14" y="28" font-family="${escapeXml(FONT_STACK)}" font-size="14" fill="${textColor}">${tspans}</text></g>`;
}

function renderTextNodeSvg(
  node: CanvasNode,
  offsetX: number,
  offsetY: number,
  theme: SvgTheme,
): string {
  const td = node.data as TextNodeData;
  const b = getNodeBounds(node);
  const x = b.x - offsetX;
  const y = b.y - offsetY;
  const color =
    theme === 'dark' && td.color.toLowerCase() === '#171717' ? '#F4F4F6' : td.color;
  const fontSize = td.fontSize || 16;
  const lineHeight = Math.round(fontSize * 1.35);

  const lines = wrapLines(td.text || '', (b.w - 12) / (fontSize * 0.55));
  const tspans = lines
    .map(
      (line, idx) =>
        `<tspan x="8" dy="${idx === 0 ? 0 : lineHeight}">${escapeXml(line)}</tspan>`,
    )
    .join('');

  return `<g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})"><text x="8" y="${fontSize + 6}" font-family="${escapeXml(FONT_STACK)}" font-size="${fontSize}" font-weight="500" fill="${color}">${tspans}</text></g>`;
}

/**
 * Renders the contents spatially enclosed inside a specific Frame node
 * into a standalone, GitHub README-safe SVG (no foreignObject, no scripts).
 */
export function renderFrameToSvg(
  canvas: CanvasStateDTO,
  frameNode: CanvasNode,
  theme: SvgTheme = 'light',
): string {
  const frameBounds = getNodeBounds(frameNode);
  const fw = Math.max(100, Math.round(frameBounds.w));
  const fh = Math.max(80, Math.round(frameBounds.h));
  const fx = frameBounds.x;
  const fy = frameBounds.y;

  // Capture all non-frame nodes whose center sits inside the Frame
  const capturedNodes = canvas.nodes.filter((n) => {
    if (n.id === frameNode.id || n.type === 'frame') return false;
    const b = getNodeBounds(n);
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    return cx >= fx && cx <= fx + fw && cy >= fy && cy <= fy + fh;
  });

  const nodeMap = new Map(capturedNodes.map((n) => [n.id, n]));
  const capturedEdges = canvas.edges.filter(
    (e) => nodeMap.has(e.source) && nodeMap.has(e.target),
  );

  const isDark = theme === 'dark';
  const bg = isDark ? '#0F0F12' : '#FAFAFA';
  const dotColor = isDark ? '#26262E' : '#E4E4E8';
  const borderColor = isDark ? '#27272F' : '#E4E4E7';
  const arrowStroke = isDark ? '#52525E' : '#B8B8C2';

  const edgesMarkup = capturedEdges
    .map((e) => renderEdgeSvg(e, nodeMap, fx, fy, theme))
    .join('');

  const nodesMarkup = capturedNodes
    .map((n) => {
      switch (n.type) {
        case 'erd':
          return renderErdNodeSvg(n, fx, fy, theme);
        case 'shape':
          return renderShapeNodeSvg(n, fx, fy, theme);
        case 'sticky':
          return renderStickyNodeSvg(n, fx, fy, theme);
        case 'text':
          return renderTextNodeSvg(n, fx, fy, theme);
        default:
          return '';
      }
    })
    .join('');

  const frameTitle = (frameNode.data as FrameNodeData).title || 'Skemic Diagram';

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${fw}" height="${fh}" viewBox="0 0 ${fw} ${fh}" role="img" aria-label="${escapeXml(frameTitle)}">`,
    `<title>${escapeXml(frameTitle)}</title>`,
    `<defs>`,
    `<pattern id="skemic-dots" width="26" height="26" patternUnits="userSpaceOnUse">`,
    `<circle cx="13" cy="13" r="1.5" fill="${dotColor}"/>`,
    `</pattern>`,
    `<filter id="card-shadow" x="-10%" y="-10%" width="125%" height="130%">`,
    `<feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#000000" flood-opacity="${isDark ? '0.4' : '0.07'}"/>`,
    `</filter>`,
    `<marker id="skemic-chevron" viewBox="0 0 12 12" refX="9.5" refY="6" markerUnits="userSpaceOnUse" markerWidth="13" markerHeight="13" orient="auto-start-reverse">`,
    `<path d="M 2.5 2.2 L 9.5 6 L 2.5 9.8" fill="none" stroke="${arrowStroke}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`,
    `</marker>`,
    `<clipPath id="frame-clip"><rect x="0" y="0" width="${fw}" height="${fh}" rx="14"/></clipPath>`,
    `</defs>`,
    `<g clip-path="url(#frame-clip)">`,
    `<rect x="0" y="0" width="${fw}" height="${fh}" fill="${bg}"/>`,
    `<rect x="0" y="0" width="${fw}" height="${fh}" fill="url(#skemic-dots)"/>`,
    edgesMarkup,
    nodesMarkup,
    `</g>`,
    `<rect x="0.75" y="0.75" width="${fw - 1.5}" height="${fh - 1.5}" rx="14" fill="none" stroke="${borderColor}" stroke-width="1.5"/>`,
    `</svg>`,
  ].join('');
}

export interface PreviewSvgOptions {
  width?: number;
  height?: number;
}

/**
 * Renders an auto-fitted preview SVG of the entire whiteboard canvas
 * for authenticated Dashboard project cards and 1200x630 Open Graph previews.
 */
export function renderCanvasPreviewSvg(
  canvas: CanvasStateDTO,
  theme: SvgTheme = 'light',
  options?: PreviewSvgOptions,
): string {
  const isDark = theme === 'dark';
  const bg = isDark ? '#131317' : '#FAFAFA';
  const dotColor = isDark ? '#26262E' : '#E4E4E8';
  const arrowStroke = isDark ? '#52525E' : '#B8B8C2';
  const frameStroke = isDark ? '#32323C' : '#D4D4D8';

  const fixedW = options?.width;
  const fixedH = options?.height;
  const sizeAttrs = fixedW && fixedH ? ` width="${fixedW}" height="${fixedH}"` : '';

  if (canvas.nodes.length === 0) {
    const emptyW = fixedW ?? 480;
    const emptyH = fixedH ?? 240;
    return [
      `<svg xmlns="http://www.w3.org/2000/svg"${sizeAttrs} viewBox="0 0 ${emptyW} ${emptyH}" preserveAspectRatio="xMidYMid slice">`,
      `<defs>`,
      `<pattern id="prev-dots" width="26" height="26" patternUnits="userSpaceOnUse">`,
      `<circle cx="13" cy="13" r="1.5" fill="${dotColor}"/>`,
      `</pattern>`,
      `</defs>`,
      `<rect width="${emptyW}" height="${emptyH}" fill="${bg}"/>`,
      `<rect width="${emptyW}" height="${emptyH}" fill="url(#prev-dots)"/>`,
      `</svg>`,
    ].join('');
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of canvas.nodes) {
    const b = getNodeBounds(n);
    if (b.x < minX) minX = b.x;
    if (b.y < minY) minY = b.y;
    if (b.x + b.w > maxX) maxX = b.x + b.w;
    if (b.y + b.h > maxY) maxY = b.y + b.h;
  }

  const pad = 48;
  const contentW = Math.max(1, maxX - minX) + pad * 2;
  const contentH = Math.max(1, maxY - minY) + pad * 2;

  // Keep a pleasant minimum canvas area (~16:9) so small diagrams aren't over-magnified
  let targetW = Math.max(contentW, 560);
  let targetH = Math.max(contentH, 300);

  // Match requested aspect ratio (e.g. 1200x630 OG image) with zero letterboxing
  if (fixedW && fixedH) {
    const desiredAspect = fixedW / fixedH;
    const currentAspect = targetW / targetH;
    if (currentAspect < desiredAspect) {
      targetW = targetH * desiredAspect;
    } else {
      targetH = targetW / desiredAspect;
    }
  }

  const offsetX = minX - pad - (targetW - contentW) / 2;
  const offsetY = minY - pad - (targetH - contentH) / 2;

  const vw = Math.round(targetW);
  const vh = Math.round(targetH);

  const nodeMap = new Map(canvas.nodes.map((n) => [n.id, n]));

  const framesMarkup = canvas.nodes
    .filter((n) => n.type === 'frame')
    .map((n) => {
      const b = getNodeBounds(n);
      const x = b.x - offsetX;
      const y = b.y - offsetY;
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${b.w}" height="${b.h}" rx="14" fill="none" stroke="${frameStroke}" stroke-width="1.5" stroke-dasharray="6 5"/>`;
    })
    .join('');

  const edgesMarkup = canvas.edges
    .map((e) => renderEdgeSvg(e, nodeMap, offsetX, offsetY, theme))
    .join('');

  const nodesMarkup = canvas.nodes
    .filter((n) => n.type !== 'frame')
    .map((n) => {
      switch (n.type) {
        case 'erd':
          return renderErdNodeSvg(n, offsetX, offsetY, theme);
        case 'shape':
          return renderShapeNodeSvg(n, offsetX, offsetY, theme);
        case 'sticky':
          return renderStickyNodeSvg(n, offsetX, offsetY, theme);
        case 'text':
          return renderTextNodeSvg(n, offsetX, offsetY, theme);
        default:
          return '';
      }
    })
    .join('');

  return [
    `<svg xmlns="http://www.w3.org/2000/svg"${sizeAttrs} viewBox="0 0 ${vw} ${vh}" preserveAspectRatio="xMidYMid meet">`,
    `<defs>`,
    `<pattern id="prev-dots" width="26" height="26" patternUnits="userSpaceOnUse">`,
    `<circle cx="13" cy="13" r="1.5" fill="${dotColor}"/>`,
    `</pattern>`,
    `<filter id="card-shadow" x="-10%" y="-10%" width="125%" height="130%">`,
    `<feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#000000" flood-opacity="${isDark ? '0.4' : '0.07'}"/>`,
    `</filter>`,
    `<marker id="skemic-chevron" viewBox="0 0 12 12" refX="9.5" refY="6" markerUnits="userSpaceOnUse" markerWidth="13" markerHeight="13" orient="auto-start-reverse">`,
    `<path d="M 2.5 2.2 L 9.5 6 L 2.5 9.8" fill="none" stroke="${arrowStroke}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`,
    `</marker>`,
    `</defs>`,
    `<rect width="${vw}" height="${vh}" fill="${bg}"/>`,
    `<rect width="${vw}" height="${vh}" fill="url(#prev-dots)"/>`,
    framesMarkup,
    edgesMarkup,
    nodesMarkup,
    `</svg>`,
  ].join('');
}
