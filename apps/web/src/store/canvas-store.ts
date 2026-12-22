import type {
  CanvasEdge,
  CanvasEdgeStyle,
  CanvasNode,
  CanvasNodeData,
  CanvasNodeType,
  CanvasStateDTO,
  ErdNodeData,
  FrameNodeData,
  ShapeKind,
} from '@skemic/shared';
import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
} from '@xyflow/react';
import { create } from 'zustand';

export type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'error';

export type FlowNode = Node<CanvasNodeData, CanvasNodeType>;
export type FlowEdge = Edge<{ styleType?: CanvasEdgeStyle }>;

export interface ClipboardPayload {
  type: 'skemic/clipboard/v1';
  nodes: CanvasNode[];
  edges: CanvasEdge[];
}

const MAX_HISTORY = 50;
const VALID_NODE_TYPES = new Set<CanvasNodeType>(['shape', 'erd', 'frame', 'text', 'sticky']);

export function parseClipboardPayload(raw: string): ClipboardPayload | null {
  try {
    const parsed = JSON.parse(raw) as Partial<ClipboardPayload>;
    if (
      !parsed ||
      parsed.type !== 'skemic/clipboard/v1' ||
      !Array.isArray(parsed.nodes) ||
      !Array.isArray(parsed.edges) ||
      parsed.nodes.length === 0
    ) {
      return null;
    }
    const validNodes = parsed.nodes.every(
      (n) =>
        n &&
        typeof n.id === 'string' &&
        VALID_NODE_TYPES.has(n.type) &&
        n.position &&
        typeof n.position.x === 'number' &&
        typeof n.position.y === 'number' &&
        n.data &&
        typeof n.data === 'object',
    );
    if (!validNodes) return null;
    return parsed as ClipboardPayload;
  } catch {
    return null;
  }
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`;
}

export function fromCanvasStateDTO(state: CanvasStateDTO): {
  nodes: FlowNode[];
  edges: FlowEdge[];
} {
  const nodes: FlowNode[] = state.nodes.map((n) => {
    const isLockedFrame = n.type === 'frame' && Boolean((n.data as FrameNodeData).locked);
    return {
      id: n.id,
      type: n.type,
      position: n.position,
      data: structuredClone(n.data),
      zIndex: n.zIndex ?? (n.type === 'frame' ? -1 : 0),
      draggable: !isLockedFrame,
      selectable: !isLockedFrame,
      style: {
        ...(n.width ? { width: n.width } : {}),
        ...(n.height && n.type !== 'erd' ? { height: n.height } : {}),
        ...(isLockedFrame ? { pointerEvents: 'none' as const } : {}),
      },
    };
  });

  const edges: FlowEdge[] = state.edges.map((e) => {
    const styleType = e.styleType ?? 'bezier';
    return {
      id: e.id,
      type: 'skemic',
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle ?? undefined,
      targetHandle: e.targetHandle ?? undefined,
      label: e.label,
      data: { styleType },
    };
  });

  return { nodes, edges };
}

export function toCanvasStateDTO(nodes: FlowNode[], edges: FlowEdge[]): CanvasStateDTO {
  const cleanNodes: CanvasNode[] = nodes.map((n) => {
    const width =
      n.measured?.width ??
      (typeof n.style?.width === 'number' ? n.style.width : undefined) ??
      n.width;
    const height =
      n.measured?.height ??
      (typeof n.style?.height === 'number' ? n.style.height : undefined) ??
      n.height;

    const clean: CanvasNode = {
      id: n.id,
      type: (n.type ?? 'shape') as CanvasNodeType,
      position: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
      data: structuredClone(n.data),
    };
    if (width && width > 0) clean.width = Math.round(width);
    if (height && height > 0) clean.height = Math.round(height);
    if (typeof n.zIndex === 'number') clean.zIndex = n.zIndex;
    return clean;
  });

  const cleanEdges: CanvasEdge[] = edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle ?? null,
    targetHandle: e.targetHandle ?? null,
    ...(typeof e.label === 'string' && e.label.length > 0 ? { label: e.label } : {}),
    styleType: e.data?.styleType ?? 'bezier',
  }));

  return { nodes: cleanNodes, edges: cleanEdges };
}

interface FrameDragSession {
  frameId: string;
  lastX: number;
  lastY: number;
  containedIds: Set<string>;
}

interface CanvasStoreState {
  nodes: FlowNode[];
  edges: FlowEdge[];
  readOnly: boolean;
  defaultEdgeStyle: CanvasEdgeStyle;
  revision: number;
  saveStatus: SaveStatus;
  frameDrag: FrameDragSession | null;

  // Local-only clipboard & history (never synced to Yjs or Postgres)
  clipboard: ClipboardPayload | null;
  pasteCount: number;
  past: CanvasStateDTO[];
  future: CanvasStateDTO[];
  lastDataEditAt: number;
  lastDataEditNodeId: string | null;
  dragSnapshot: CanvasStateDTO | null;

  hydrate: (state: CanvasStateDTO, readOnly: boolean) => void;
  setReadOnly: (readOnly: boolean) => void;
  setSaveStatus: (status: SaveStatus) => void;
  setDefaultEdgeStyle: (style: CanvasEdgeStyle) => void;

  onNodesChange: (changes: NodeChange<FlowNode>[]) => void;
  onEdgesChange: (changes: EdgeChange<FlowEdge>[]) => void;
  onConnect: (connection: Connection) => void;

  addNode: (
    type: CanvasNodeType,
    position: { x: number; y: number },
    options?: { shapeKind?: ShapeKind },
  ) => void;
  updateNodeData: (id: string, patch: Record<string, unknown>) => void;
  toggleFrameLock: (id: string) => void;
  updateEdgeStyle: (edgeId: string, styleType: CanvasEdgeStyle) => void;
  deleteEdge: (edgeId: string) => void;
  deleteSelected: () => void;

  copySelected: () => ClipboardPayload | null;
  pastePayload: (external?: ClipboardPayload | null) => void;
  undo: () => void;
  redo: () => void;

  beginNodeDrag: (node: FlowNode) => void;
  moveNodeDrag: (node: FlowNode) => void;
  endNodeDrag: () => void;
}

function pushPast(past: CanvasStateDTO[], snapshot: CanvasStateDTO): CanvasStateDTO[] {
  const next = [...past, snapshot];
  return next.length > MAX_HISTORY ? next.slice(next.length - MAX_HISTORY) : next;
}

export const useCanvasStore = create<CanvasStoreState>((set, get) => ({
  nodes: [],
  edges: [],
  readOnly: false,
  defaultEdgeStyle: 'bezier',
  revision: 0,
  saveStatus: 'saved',
  frameDrag: null,
  clipboard: null,
  pasteCount: 0,
  past: [],
  future: [],
  lastDataEditAt: 0,
  lastDataEditNodeId: null,
  dragSnapshot: null,

  hydrate: (state, readOnly) => {
    const { nodes, edges } = fromCanvasStateDTO(state);
    set({
      nodes,
      edges,
      readOnly,
      revision: 0,
      saveStatus: 'saved',
      frameDrag: null,
      past: [],
      future: [],
      dragSnapshot: null,
    });
  },

  setReadOnly: (readOnly) => set({ readOnly }),
  setSaveStatus: (saveStatus) => set({ saveStatus }),
  setDefaultEdgeStyle: (defaultEdgeStyle) => set({ defaultEdgeStyle }),

  onNodesChange: (changes) => {
    const { readOnly, nodes, edges } = get();
    const allowedChanges = readOnly
      ? changes.filter((c) => c.type === 'select' || c.type === 'dimensions')
      : changes;

    if (allowedChanges.length === 0) return;

    const isRemoval = allowedChanges.some((c) => c.type === 'remove');
    const isResizeEnd = allowedChanges.some((c) => c.type === 'dimensions' && c.resizing === false);
    const isDragEnd = allowedChanges.some((c) => c.type === 'position' && !c.dragging);

    const mutatesDocument =
      isRemoval ||
      isResizeEnd ||
      isDragEnd ||
      allowedChanges.some((c) => c.type === 'add' || c.type === 'replace');

    const snapshotBefore =
      !readOnly && (isRemoval || isResizeEnd) ? toCanvasStateDTO(nodes, edges) : null;

    const nextNodes = applyNodeChanges(allowedChanges, nodes);
    set((s) => ({
      nodes: nextNodes,
      ...(snapshotBefore
        ? { past: pushPast(s.past, snapshotBefore), future: [] }
        : {}),
      ...(mutatesDocument && !readOnly
        ? { revision: s.revision + 1, saveStatus: 'unsaved' as const }
        : {}),
    }));
  },

  onEdgesChange: (changes) => {
    const { readOnly, nodes, edges } = get();
    const allowedChanges = readOnly ? changes.filter((c) => c.type === 'select') : changes;
    if (allowedChanges.length === 0) return;

    const mutatesDocument = allowedChanges.some(
      (c) => c.type === 'remove' || c.type === 'add' || c.type === 'replace',
    );
    const snapshotBefore =
      !readOnly && mutatesDocument ? toCanvasStateDTO(nodes, edges) : null;

    const nextEdges = applyEdgeChanges(allowedChanges, edges);
    set((s) => ({
      edges: nextEdges,
      ...(snapshotBefore
        ? { past: pushPast(s.past, snapshotBefore), future: [] }
        : {}),
      ...(mutatesDocument && !readOnly
        ? { revision: s.revision + 1, saveStatus: 'unsaved' as const }
        : {}),
    }));
  },

  onConnect: (connection) => {
    const { readOnly, nodes, edges } = get();
    if (readOnly) return;

    const snapshotBefore = toCanvasStateDTO(nodes, edges);
    const sourceNode = nodes.find((n) => n.id === connection.source);
    const targetNode = nodes.find((n) => n.id === connection.target);
    const isErdConnection = sourceNode?.type === 'erd' && targetNode?.type === 'erd';
    const initialStyle: CanvasEdgeStyle = isErdConnection ? 'bezier' : 'arrow';

    const newEdge: FlowEdge = {
      id: makeId('edge'),
      type: 'skemic',
      source: connection.source,
      target: connection.target,
      sourceHandle: connection.sourceHandle ?? undefined,
      targetHandle: connection.targetHandle ?? undefined,
      data: { styleType: initialStyle },
    };

    set((s) => ({
      edges: addEdge(newEdge, edges),
      past: pushPast(s.past, snapshotBefore),
      future: [],
      revision: s.revision + 1,
      saveStatus: 'unsaved',
    }));
  },

  addNode: (type, position, options) => {
    const { readOnly, nodes, edges } = get();
    if (readOnly) return;

    const snapshotBefore = toCanvasStateDTO(nodes, edges);
    const id = makeId(type);
    let node: FlowNode;

    if (type === 'erd') {
      const erdCount = nodes.filter((n) => n.type === 'erd').length;
      node = {
        id,
        type: 'erd',
        position,
        zIndex: 1,
        style: { width: 200 },
        data: {
          tableName: erdCount === 0 ? 'users' : `table_${erdCount + 1}`,
          columns: [
            { id: makeId('col'), name: 'id', type: 'uuid', isPrimaryKey: true },
            { id: makeId('col'), name: 'name', type: 'varchar' },
          ],
        },
      };
    } else if (type === 'frame') {
      const frameCount = nodes.filter((n) => n.type === 'frame').length;
      node = {
        id,
        type: 'frame',
        position,
        zIndex: -1,
        style: { width: 560, height: 380 },
        data: {
          title: `Frame ${frameCount + 1}`,
          publicId: crypto.randomUUID().replace(/-/g, '').slice(0, 12),
          locked: false,
        },
      };
    } else if (type === 'text') {
      node = {
        id,
        type: 'text',
        position,
        zIndex: 2,
        style: { width: 200, height: 48 },
        data: {
          text: 'Double-click to edit',
          fontSize: 16,
          color: '#171717',
        },
      };
    } else if (type === 'sticky') {
      node = {
        id,
        type: 'sticky',
        position,
        zIndex: 2,
        style: { width: 200, height: 150 },
        data: {
          text: '',
          color: '#FEF3C7',
        },
      };
    } else {
      const kind: ShapeKind = options?.shapeKind ?? 'rounded';
      node = {
        id,
        type: 'shape',
        position,
        zIndex: 1,
        style: { width: 160, height: kind === 'rhombus' ? 110 : 84 },
        data: {
          kind,
          label: 'Label',
          fill: '#FFFFFF',
          stroke: '#D4D4D8',
        },
      };
    }

    set((s) => ({
      nodes: [...s.nodes.map((n) => ({ ...n, selected: false })), { ...node, selected: true }],
      past: pushPast(s.past, snapshotBefore),
      future: [],
      revision: s.revision + 1,
      saveStatus: 'unsaved',
    }));
  },

  updateNodeData: (id, patch) => {
    const { readOnly, nodes, edges, lastDataEditAt, lastDataEditNodeId } = get();
    if (readOnly) return;

    const now = Date.now();
    // Coalesce rapid keystrokes on the same node within 600ms into a single undo step
    const shouldPushHistory = lastDataEditNodeId !== id || now - lastDataEditAt > 600;
    const snapshotBefore = shouldPushHistory ? toCanvasStateDTO(nodes, edges) : null;

    set((s) => ({
      nodes: s.nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)),
      ...(snapshotBefore ? { past: pushPast(s.past, snapshotBefore), future: [] } : {}),
      lastDataEditAt: now,
      lastDataEditNodeId: id,
      revision: s.revision + 1,
      saveStatus: 'unsaved',
    }));
  },

  toggleFrameLock: (id) => {
    const { readOnly, nodes, edges } = get();
    if (readOnly) return;

    const target = nodes.find((n) => n.id === id && n.type === 'frame');
    if (!target) return;

    const snapshotBefore = toCanvasStateDTO(nodes, edges);
    const nextLocked = !(target.data as FrameNodeData).locked;

    set((s) => ({
      nodes: s.nodes.map((n) => {
        if (n.id !== id) return n;
        const nextStyle = { ...(n.style ?? {}) };
        if (nextLocked) {
          nextStyle.pointerEvents = 'none';
        } else {
          delete nextStyle.pointerEvents;
        }
        return {
          ...n,
          selected: nextLocked ? false : n.selected,
          draggable: !nextLocked,
          selectable: !nextLocked,
          style: nextStyle,
          data: { ...n.data, locked: nextLocked },
        };
      }),
      past: pushPast(s.past, snapshotBefore),
      future: [],
      revision: s.revision + 1,
      saveStatus: 'unsaved',
    }));
  },

  updateEdgeStyle: (edgeId, styleType) => {
    const { readOnly, nodes, edges } = get();
    if (readOnly) return;

    const snapshotBefore = toCanvasStateDTO(nodes, edges);
    set((s) => ({
      edges: s.edges.map((e) =>
        e.id === edgeId
          ? {
              ...e,
              data: { ...e.data, styleType },
            }
          : e,
      ),
      past: pushPast(s.past, snapshotBefore),
      future: [],
      revision: s.revision + 1,
      saveStatus: 'unsaved',
    }));
  },

  deleteEdge: (edgeId) => {
    const { readOnly, nodes, edges } = get();
    if (readOnly) return;

    const snapshotBefore = toCanvasStateDTO(nodes, edges);
    set((s) => ({
      edges: s.edges.filter((e) => e.id !== edgeId),
      past: pushPast(s.past, snapshotBefore),
      future: [],
      revision: s.revision + 1,
      saveStatus: 'unsaved',
    }));
  },

  deleteSelected: () => {
    const { readOnly, nodes, edges } = get();
    if (readOnly) return;

    const selectedNodeIds = new Set(nodes.filter((n) => n.selected).map((n) => n.id));
    const hasSelectedEdges = edges.some((e) => e.selected);
    if (selectedNodeIds.size === 0 && !hasSelectedEdges) return;

    const snapshotBefore = toCanvasStateDTO(nodes, edges);
    set((s) => ({
      nodes: s.nodes.filter((n) => !selectedNodeIds.has(n.id)),
      edges: s.edges.filter(
        (e) =>
          !e.selected &&
          !selectedNodeIds.has(e.source) &&
          !selectedNodeIds.has(e.target),
      ),
      past: pushPast(s.past, snapshotBefore),
      future: [],
      revision: s.revision + 1,
      saveStatus: 'unsaved',
    }));
  },

  copySelected: () => {
    const { nodes, edges } = get();
    const selectedNodes = nodes.filter((n) => n.selected);
    if (selectedNodes.length === 0) return null;

    const selectedIds = new Set(selectedNodes.map((n) => n.id));
    const internalEdges = edges.filter(
      (e) => selectedIds.has(e.source) && selectedIds.has(e.target),
    );

    const dto = toCanvasStateDTO(selectedNodes, internalEdges);
    const payload: ClipboardPayload = {
      type: 'skemic/clipboard/v1',
      nodes: dto.nodes,
      edges: dto.edges,
    };

    set({ clipboard: payload, pasteCount: 0 });
    return payload;
  },

  pastePayload: (external) => {
    const { readOnly, nodes, edges, clipboard, pasteCount } = get();
    if (readOnly) return;

    const sourcePayload = external ?? clipboard;
    if (!sourcePayload || sourcePayload.nodes.length === 0) return;

    const snapshotBefore = toCanvasStateDTO(nodes, edges);
    const nextCount = external && external !== clipboard ? 1 : pasteCount + 1;
    const offset = 28 * nextCount;

    const nodeIdMap = new Map<string, string>();
    const colIdMap = new Map<string, string>();

    const clonedNodes: CanvasNode[] = sourcePayload.nodes.map((n) => {
      const newId = makeId(n.type);
      nodeIdMap.set(n.id, newId);

      const clonedData = structuredClone(n.data);
      if (n.type === 'erd') {
        const erd = clonedData as ErdNodeData;
        erd.columns = erd.columns.map((col) => {
          const newColId = makeId('col');
          colIdMap.set(col.id, newColId);
          return { ...col, id: newColId };
        });
      } else if (n.type === 'frame') {
        const frame = clonedData as FrameNodeData;
        frame.publicId = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
        frame.locked = false;
      }

      return {
        ...n,
        id: newId,
        position: {
          x: n.position.x + offset,
          y: n.position.y + offset,
        },
        data: clonedData,
      };
    });

    function remapHandle(handle?: string | null): string | null {
      if (!handle) return null;
      const match = handle.match(/^(.+)-(left|right)$/);
      if (match && colIdMap.has(match[1])) {
        return `${colIdMap.get(match[1])}-${match[2]}`;
      }
      return handle;
    }

    const clonedEdges: CanvasEdge[] = sourcePayload.edges
      .filter((e) => nodeIdMap.has(e.source) && nodeIdMap.has(e.target))
      .map((e) => ({
        ...e,
        id: makeId('edge'),
        source: nodeIdMap.get(e.source)!,
        target: nodeIdMap.get(e.target)!,
        sourceHandle: remapHandle(e.sourceHandle),
        targetHandle: remapHandle(e.targetHandle),
      }));

    const { nodes: newFlowNodes, edges: newFlowEdges } = fromCanvasStateDTO({
      nodes: clonedNodes,
      edges: clonedEdges,
    });

    set((s) => ({
      nodes: [
        ...s.nodes.map((n) => ({ ...n, selected: false })),
        ...newFlowNodes.map((n) => ({ ...n, selected: true })),
      ],
      edges: [
        ...s.edges.map((e) => ({ ...e, selected: false })),
        ...newFlowEdges.map((e) => ({ ...e, selected: true })),
      ],
      clipboard: sourcePayload,
      pasteCount: nextCount,
      past: pushPast(s.past, snapshotBefore),
      future: [],
      revision: s.revision + 1,
      saveStatus: 'unsaved',
    }));
  },

  undo: () => {
    const { readOnly, past, nodes, edges } = get();
    if (readOnly || past.length === 0) return;

    const previous = past[past.length - 1];
    const currentSnapshot = toCanvasStateDTO(nodes, edges);
    const restored = fromCanvasStateDTO(previous);

    set((s) => ({
      nodes: restored.nodes,
      edges: restored.edges,
      past: s.past.slice(0, -1),
      future: [currentSnapshot, ...s.future].slice(0, MAX_HISTORY),
      lastDataEditNodeId: null,
      revision: s.revision + 1,
      saveStatus: 'unsaved',
    }));
  },

  redo: () => {
    const { readOnly, future, nodes, edges } = get();
    if (readOnly || future.length === 0) return;

    const next = future[0];
    const currentSnapshot = toCanvasStateDTO(nodes, edges);
    const restored = fromCanvasStateDTO(next);

    set((s) => ({
      nodes: restored.nodes,
      edges: restored.edges,
      past: pushPast(s.past, currentSnapshot),
      future: s.future.slice(1),
      lastDataEditNodeId: null,
      revision: s.revision + 1,
      saveStatus: 'unsaved',
    }));
  },

  beginNodeDrag: (node) => {
    const { readOnly, nodes, edges } = get();
    if (readOnly) return;

    const dragSnapshot = toCanvasStateDTO(nodes, edges);

    if (node.type !== 'frame') {
      set({ dragSnapshot, frameDrag: null });
      return;
    }

    const fw =
      node.measured?.width ??
      (typeof node.style?.width === 'number' ? node.style.width : 560);
    const fh =
      node.measured?.height ??
      (typeof node.style?.height === 'number' ? node.style.height : 380);
    const fx = node.position.x;
    const fy = node.position.y;

    const containedIds = new Set<string>();
    for (const n of nodes) {
      if (n.id === node.id || n.type === 'frame') continue;
      const nw = n.measured?.width ?? (typeof n.style?.width === 'number' ? n.style.width : 160);
      const nh = n.measured?.height ?? (typeof n.style?.height === 'number' ? n.style.height : 80);
      const cx = n.position.x + nw / 2;
      const cy = n.position.y + nh / 2;
      if (cx >= fx && cx <= fx + fw && cy >= fy && cy <= fy + fh) {
        containedIds.add(n.id);
      }
    }

    set({
      dragSnapshot,
      frameDrag: {
        frameId: node.id,
        lastX: fx,
        lastY: fy,
        containedIds,
      },
    });
  },

  moveNodeDrag: (node) => {
    const { frameDrag, readOnly } = get();
    if (readOnly || !frameDrag || frameDrag.frameId !== node.id) return;

    const dx = node.position.x - frameDrag.lastX;
    const dy = node.position.y - frameDrag.lastY;
    if (dx === 0 && dy === 0) return;

    set((s) => ({
      nodes: s.nodes.map((n) =>
        frameDrag.containedIds.has(n.id)
          ? { ...n, position: { x: n.position.x + dx, y: n.position.y + dy } }
          : n,
      ),
      frameDrag: {
        ...frameDrag,
        lastX: node.position.x,
        lastY: node.position.y,
      },
    }));
  },

  endNodeDrag: () => {
    const { frameDrag, dragSnapshot, readOnly } = get();
    set((s) => ({
      frameDrag: null,
      dragSnapshot: null,
      ...(!readOnly && dragSnapshot
        ? { past: pushPast(s.past, dragSnapshot), future: [] }
        : {}),
      ...(!readOnly && frameDrag && frameDrag.containedIds.size > 0
        ? { revision: s.revision + 1, saveStatus: 'unsaved' as const }
        : {}),
    }));
  },
}));
