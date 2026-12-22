export type CanvasNodeType = 'shape' | 'erd' | 'frame' | 'text' | 'sticky';

export type ShapeKind = 'rectangle' | 'rounded' | 'rhombus' | 'ellipse';

export interface ErdColumn {
  id: string;
  name: string;
  type: string;
  isPrimaryKey?: boolean;
  isForeignKey?: boolean;
}

export interface ShapeNodeData {
  kind: ShapeKind;
  label: string;
  fill: string;
  stroke: string;
  [key: string]: unknown;
}

export interface ErdNodeData {
  tableName: string;
  columns: ErdColumn[];
  [key: string]: unknown;
}

export interface FrameNodeData {
  title: string;
  publicId: string;
  locked?: boolean;
  [key: string]: unknown;
}

export interface TextNodeData {
  text: string;
  fontSize: number;
  color: string;
  [key: string]: unknown;
}

export interface StickyNodeData {
  text: string;
  color: string;
  [key: string]: unknown;
}

export type CanvasNodeData =
  | ShapeNodeData
  | ErdNodeData
  | FrameNodeData
  | TextNodeData
  | StickyNodeData;

export interface CanvasNode {
  id: string;
  type: CanvasNodeType;
  position: { x: number; y: number };
  width?: number;
  height?: number;
  zIndex?: number;
  data: CanvasNodeData;
}

export type CanvasEdgeStyle = 'bezier' | 'arrow' | 'dashed';

export interface CanvasEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  label?: string;
  styleType?: CanvasEdgeStyle;
}

export interface CanvasStateDTO {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
}
