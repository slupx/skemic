import { HocuspocusProvider } from '@hocuspocus/provider';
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
  applyEdgeChanges,
  applyNodeChanges,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
} from '@xyflow/react';
import * as Y from 'yjs';
import { create } from 'zustand';

export type CollabStatus = 'connecting' | 'connected' | 'disconnected';

export type FlowNode = Node<CanvasNodeData, CanvasNodeType>;
export type FlowEdge = Edge<{ styleType?: CanvasEdgeStyle }>;

export interface CollaboratorPresence {
  clientId: number;
  userId: string;
  name: string;
  image: string | null;
  color: string;
  cursor: { x: number; y: number } | null;
}

export interface ClipboardPayload {
  type: 'skemic/clipboard/v1';
  nodes: CanvasNode[];
  edges: CanvasEdge[];
}

const LOCAL_ORIGIN = 'skemic-local';
const VALID_NODE_TYPES = new Set<CanvasNodeType>(['shape', 'erd', 'frame', 'text', 'sticky']);
const PRESENCE_COLORS = [
  '#FF1249',
  '#2563EB',
  '#059669',
  '#D97706',
  '#7C3AED',
  '#0891B2',
  '#DB2777',
  '#4F46E5',
];

function colorForUser(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i += 1) {
    hash = (hash * 31 + userId.charCodeAt(i)) | 0;
  }
  return PRESENCE_COLORS[Math.abs(hash) % PRESENCE_COLORS.length];
}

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

function canvasNodeToFlowNode(n: CanvasNode, existing?: FlowNode): FlowNode {
  const isLockedFrame = n.type === 'frame' && Boolean((n.data as FrameNodeData).locked);
  return {
    id: n.id,
    type: n.type,
    position: n.position,
    data: structuredClone(n.data),
    zIndex: n.zIndex ?? (n.type === 'frame' ? -1 : 0),
    draggable: !isLockedFrame,
    selectable: !isLockedFrame,
    selected: isLockedFrame ? false : (existing?.selected ?? false),
    measured: existing?.measured,
    style: {
      ...(n.width ? { width: n.width } : {}),
      ...(n.height && n.type !== 'erd' ? { height: n.height } : {}),
      ...(isLockedFrame ? { pointerEvents: 'none' as const } : {}),
    },
  };
}

function canvasEdgeToFlowEdge(e: CanvasEdge, existing?: FlowEdge): FlowEdge {
  const styleType = e.styleType ?? 'bezier';
  return {
    id: e.id,
    type: 'skemic',
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle ?? undefined,
    targetHandle: e.targetHandle ?? undefined,
    label: e.label,
    selected: existing?.selected ?? false,
    data: { styleType },
  };
}

function flowNodeToCanvasNode(n: FlowNode): CanvasNode {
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
  if (height && height > 0 && n.type !== 'erd') clean.height = Math.round(height);
  if (typeof n.zIndex === 'number') clean.zIndex = n.zIndex;
  return clean;
}

function flowEdgeToCanvasEdge(e: FlowEdge): CanvasEdge {
  return {
    id: e.id,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle ?? null,
    targetHandle: e.targetHandle ?? null,
    ...(typeof e.label === 'string' && e.label.length > 0 ? { label: e.label } : {}),
    styleType: e.data?.styleType ?? 'bezier',
  };
}

export function toCanvasStateDTO(nodes: FlowNode[], edges: FlowEdge[]): CanvasStateDTO {
  return {
    nodes: nodes.map(flowNodeToCanvasNode),
    edges: edges.map(flowEdgeToCanvasEdge),
  };
}

// Active Yjs session references (kept outside reactive Zustand state)
interface ActiveCollabSession {
  projectId: string;
  ydoc: Y.Doc;
  yNodes: Y.Map<CanvasNode>;
  yEdges: Y.Map<CanvasEdge>;
  provider: HocuspocusProvider;
  undoManager: Y.UndoManager;
  cleanup: () => void;
}

let activeSession: ActiveCollabSession | null = null;

interface FrameDragSession {
  frameId: string;
  lastX: number;
  lastY: number;
  containedIds: Set<string>;
}

interface ConnectCollabParams {
  projectId: string;
  readOnly: boolean;
  user: {
    id: string;
    name: string;
    image: string | null;
  };
}

interface CanvasStoreState {
  nodes: FlowNode[];
  edges: FlowEdge[];
  readOnly: boolean;
  collabStatus: CollabStatus;
  synced: boolean;
  collaborators: CollaboratorPresence[];
  frameDrag: FrameDragSession | null;

  // Local-only clipboard (never synced to Yjs)
  clipboard: ClipboardPayload | null;
  pasteCount: number;

  connectCollab: (params: ConnectCollabParams) => void;
  disconnectCollab: () => void;
  setCursor: (cursor: { x: number; y: number } | null) => void;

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
  regenerateFramePublicId: (id: string) => void;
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

export const useCanvasStore = create<CanvasStoreState>((set, get) => ({
  nodes: [],
  edges: [],
  readOnly: false,
  collabStatus: 'connecting',
  synced: false,
  collaborators: [],
  frameDrag: null,
  clipboard: null,
  pasteCount: 0,

  connectCollab: ({ projectId, readOnly, user }) => {
    // Clean up any previous session first
    get().disconnectCollab();

    const ydoc = new Y.Doc();
    const yNodes = ydoc.getMap<CanvasNode>('nodes');
    const yEdges = ydoc.getMap<CanvasEdge>('edges');
    const undoManager = new Y.UndoManager([yNodes, yEdges], {
      trackedOrigins: new Set([LOCAL_ORIGIN]),
      captureTimeout: 500,
    });

    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${window.location.host}/collab`;

    const provider = new HocuspocusProvider({
      url: wsUrl,
      name: projectId,
      document: ydoc,
      // Triggers server onAuthenticate; server authenticates via HttpOnly Better Auth cookie
      token: 'session-cookie',
    });

    const syncFromYjs = () => {
      const currentNodesMap = new Map(get().nodes.map((n) => [n.id, n]));
      const currentEdgesMap = new Map(get().edges.map((e) => [e.id, e]));

      const nextNodes: FlowNode[] = [];
      yNodes.forEach((rawNode) => {
        nextNodes.push(canvasNodeToFlowNode(rawNode, currentNodesMap.get(rawNode.id)));
      });

      const nextEdges: FlowEdge[] = [];
      yEdges.forEach((rawEdge) => {
        nextEdges.push(canvasEdgeToFlowEdge(rawEdge, currentEdgesMap.get(rawEdge.id)));
      });

      set({ nodes: nextNodes, edges: nextEdges });
    };

    const syncAwareness = () => {
      const awareness = provider.awareness;
      if (!awareness) return;

      const peers: CollaboratorPresence[] = [];
      awareness.getStates().forEach((state, clientId) => {
        if (clientId === ydoc.clientID) return;
        const u = state.user as
          | { id?: string; name?: string; image?: string | null; color?: string }
          | undefined;
        if (!u?.id || !u.name) return;

        const cursor = state.cursor as { x?: number; y?: number } | null | undefined;
        peers.push({
          clientId,
          userId: u.id,
          name: u.name,
          image: u.image ?? null,
          color: u.color ?? colorForUser(u.id),
          cursor:
            cursor && typeof cursor.x === 'number' && typeof cursor.y === 'number'
              ? { x: cursor.x, y: cursor.y }
              : null,
        });
      });

      set({ collaborators: peers });
    };

    yNodes.observe(syncFromYjs);
    yEdges.observe(syncFromYjs);

    provider.awareness?.setLocalStateField('user', {
      id: user.id,
      name: user.name,
      image: user.image,
      color: colorForUser(user.id),
    });
    provider.awareness?.on('change', syncAwareness);

    const handleStatus = ({ status }: { status: string }) => {
      const mapped: CollabStatus =
        status === 'connected'
          ? 'connected'
          : status === 'disconnected'
            ? 'disconnected'
            : 'connecting';
      set({ collabStatus: mapped });
    };

    const handleSynced = () => {
      syncFromYjs();
      set({ synced: true });
    };

    provider.on('status', handleStatus);
    provider.on('synced', handleSynced);

    activeSession = {
      projectId,
      ydoc,
      yNodes,
      yEdges,
      provider,
      undoManager,
      cleanup: () => {
        yNodes.unobserve(syncFromYjs);
        yEdges.unobserve(syncFromYjs);
        provider.awareness?.off('change', syncAwareness);
        provider.off('status', handleStatus);
        provider.off('synced', handleSynced);
        undoManager.destroy();
        provider.destroy();
        ydoc.destroy();
      },
    };

    set({
      nodes: [],
      edges: [],
      readOnly,
      collabStatus: 'connecting',
      synced: false,
      collaborators: [],
      frameDrag: null,
    });
  },

  disconnectCollab: () => {
    if (activeSession) {
      activeSession.cleanup();
      activeSession = null;
    }
    set({
      collabStatus: 'disconnected',
      synced: false,
      collaborators: [],
      frameDrag: null,
    });
  },

  setCursor: (cursor) => {
    activeSession?.provider.awareness?.setLocalStateField('cursor', cursor);
  },

  onNodesChange: (changes) => {
    const { readOnly, nodes } = get();
    const allowedChanges = readOnly
      ? changes.filter((c) => c.type === 'select' || c.type === 'dimensions')
      : changes;

    if (allowedChanges.length === 0) return;

    const nextNodes = applyNodeChanges(allowedChanges, nodes);
    set({ nodes: nextNodes });

    if (readOnly || !activeSession) return;

    const { ydoc, yNodes, yEdges } = activeSession;
    const nodeMap = new Map(nextNodes.map((n) => [n.id, n]));

    const removedIds: string[] = [];
    const mutatedIds = new Set<string>();

    for (const c of allowedChanges) {
      if (c.type === 'remove') {
        removedIds.push(c.id);
      } else if (c.type === 'position' && c.position) {
        mutatedIds.add(c.id);
      } else if (c.type === 'dimensions' && c.resizing === false) {
        mutatedIds.add(c.id);
      }
    }

    if (removedIds.length === 0 && mutatedIds.size === 0) return;

    ydoc.transact(() => {
      for (const id of removedIds) {
        yNodes.delete(id);
        // Clean up dangling edges connected to removed node
        yEdges.forEach((edge, edgeId) => {
          if (edge.source === id || edge.target === id) {
            yEdges.delete(edgeId);
          }
        });
      }
      for (const id of mutatedIds) {
        const updated = nodeMap.get(id);
        if (updated) {
          yNodes.set(id, flowNodeToCanvasNode(updated));
        }
      }
    }, LOCAL_ORIGIN);
  },

  onEdgesChange: (changes) => {
    const { readOnly, edges } = get();
    const allowedChanges = readOnly ? changes.filter((c) => c.type === 'select') : changes;
    if (allowedChanges.length === 0) return;

    const nextEdges = applyEdgeChanges(allowedChanges, edges);
    set({ edges: nextEdges });

    if (readOnly || !activeSession) return;

    const removedIds = allowedChanges
      .filter((c): c is { id: string; type: 'remove' } => c.type === 'remove')
      .map((c) => c.id);

    if (removedIds.length === 0) return;

    const { ydoc, yEdges } = activeSession;
    ydoc.transact(() => {
      for (const id of removedIds) {
        yEdges.delete(id);
      }
    }, LOCAL_ORIGIN);
  },

  onConnect: (connection) => {
    const { readOnly, nodes } = get();
    if (readOnly || !activeSession) return;

    const sourceNode = nodes.find((n) => n.id === connection.source);
    const targetNode = nodes.find((n) => n.id === connection.target);
    const isErdConnection = sourceNode?.type === 'erd' && targetNode?.type === 'erd';
    const initialStyle: CanvasEdgeStyle = isErdConnection ? 'bezier' : 'arrow';

    const newEdge: CanvasEdge = {
      id: makeId('edge'),
      source: connection.source,
      target: connection.target,
      sourceHandle: connection.sourceHandle ?? null,
      targetHandle: connection.targetHandle ?? null,
      styleType: initialStyle,
    };

    const { ydoc, yEdges } = activeSession;
    ydoc.transact(() => {
      yEdges.set(newEdge.id, newEdge);
    }, LOCAL_ORIGIN);
  },

  addNode: (type, position, options) => {
    const { readOnly, nodes } = get();
    if (readOnly || !activeSession) return;

    const id = makeId(type);
    const pos = { x: Math.round(position.x), y: Math.round(position.y) };
    let newNode: CanvasNode;

    if (type === 'erd') {
      const erdCount = nodes.filter((n) => n.type === 'erd').length;
      newNode = {
        id,
        type: 'erd',
        position: pos,
        width: 200,
        zIndex: 1,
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
      newNode = {
        id,
        type: 'frame',
        position: pos,
        width: 560,
        height: 380,
        zIndex: -1,
        data: {
          title: `Frame ${frameCount + 1}`,
          publicId: crypto.randomUUID().replace(/-/g, '').slice(0, 12),
          locked: false,
        },
      };
    } else if (type === 'text') {
      newNode = {
        id,
        type: 'text',
        position: pos,
        width: 200,
        height: 48,
        zIndex: 2,
        data: {
          text: 'Double-click to edit',
          fontSize: 16,
          color: '#171717',
        },
      };
    } else if (type === 'sticky') {
      newNode = {
        id,
        type: 'sticky',
        position: pos,
        width: 200,
        height: 150,
        zIndex: 2,
        data: {
          text: '',
          color: '#FEF3C7',
        },
      };
    } else {
      const kind: ShapeKind = options?.shapeKind ?? 'rounded';
      newNode = {
        id,
        type: 'shape',
        position: pos,
        width: 160,
        height: kind === 'rhombus' ? 110 : 84,
        zIndex: 1,
        data: {
          kind,
          label: 'Label',
          fill: '#FFFFFF',
          stroke: '#D4D4D8',
        },
      };
    }

    const { ydoc, yNodes } = activeSession;
    ydoc.transact(() => {
      yNodes.set(newNode.id, newNode);
    }, LOCAL_ORIGIN);

    // Select the newly created node locally
    set((s) => ({
      nodes: s.nodes.map((n) => ({ ...n, selected: n.id === newNode.id })),
    }));
  },

  updateNodeData: (id, patch) => {
    const { readOnly } = get();
    if (readOnly || !activeSession) return;

    const { ydoc, yNodes } = activeSession;
    const existing = yNodes.get(id);
    if (!existing) return;

    ydoc.transact(() => {
      yNodes.set(id, {
        ...existing,
        data: { ...existing.data, ...patch },
      });
    }, LOCAL_ORIGIN);
  },

  toggleFrameLock: (id) => {
    const { readOnly } = get();
    if (readOnly || !activeSession) return;

    const { ydoc, yNodes } = activeSession;
    const existing = yNodes.get(id);
    if (!existing || existing.type !== 'frame') return;

    const nextLocked = !(existing.data as FrameNodeData).locked;
    ydoc.transact(() => {
      yNodes.set(id, {
        ...existing,
        data: { ...existing.data, locked: nextLocked },
      });
    }, LOCAL_ORIGIN);
  },

  regenerateFramePublicId: (id) => {
    const { readOnly } = get();
    if (readOnly || !activeSession) return;

    const { ydoc, yNodes } = activeSession;
    const existing = yNodes.get(id);
    if (!existing || existing.type !== 'frame') return;

    const nextPublicId = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    ydoc.transact(() => {
      yNodes.set(id, {
        ...existing,
        data: { ...existing.data, publicId: nextPublicId },
      });
    }, LOCAL_ORIGIN);
  },

  updateEdgeStyle: (edgeId, styleType) => {
    const { readOnly } = get();
    if (readOnly || !activeSession) return;

    const { ydoc, yEdges } = activeSession;
    const existing = yEdges.get(edgeId);
    if (!existing) return;

    ydoc.transact(() => {
      yEdges.set(edgeId, { ...existing, styleType });
    }, LOCAL_ORIGIN);
  },

  deleteEdge: (edgeId) => {
    const { readOnly } = get();
    if (readOnly || !activeSession) return;

    const { ydoc, yEdges } = activeSession;
    ydoc.transact(() => {
      yEdges.delete(edgeId);
    }, LOCAL_ORIGIN);
  },

  deleteSelected: () => {
    const { readOnly, nodes, edges } = get();
    if (readOnly || !activeSession) return;

    const selectedNodeIds = new Set(nodes.filter((n) => n.selected).map((n) => n.id));
    const selectedEdgeIds = edges.filter((e) => e.selected).map((e) => e.id);
    if (selectedNodeIds.size === 0 && selectedEdgeIds.length === 0) return;

    const { ydoc, yNodes, yEdges } = activeSession;
    ydoc.transact(() => {
      for (const id of selectedNodeIds) {
        yNodes.delete(id);
      }
      for (const edgeId of selectedEdgeIds) {
        yEdges.delete(edgeId);
      }
      yEdges.forEach((edge, edgeId) => {
        if (selectedNodeIds.has(edge.source) || selectedNodeIds.has(edge.target)) {
          yEdges.delete(edgeId);
        }
      });
    }, LOCAL_ORIGIN);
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
    const { readOnly, clipboard, pasteCount } = get();
    if (readOnly || !activeSession) return;

    const sourcePayload = external ?? clipboard;
    if (!sourcePayload || sourcePayload.nodes.length === 0) return;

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

    // Single atomic Yjs transaction -> collaborators see all pasted nodes/edges in one frame
    const { ydoc, yNodes, yEdges } = activeSession;
    ydoc.transact(() => {
      for (const node of clonedNodes) {
        yNodes.set(node.id, node);
      }
      for (const edge of clonedEdges) {
        yEdges.set(edge.id, edge);
      }
    }, LOCAL_ORIGIN);

    const newIds = new Set(clonedNodes.map((n) => n.id));
    const newEdgeIds = new Set(clonedEdges.map((e) => e.id));
    set((s) => ({
      nodes: s.nodes.map((n) => ({ ...n, selected: newIds.has(n.id) })),
      edges: s.edges.map((e) => ({ ...e, selected: newEdgeIds.has(e.id) })),
      clipboard: sourcePayload,
      pasteCount: nextCount,
    }));
  },

  undo: () => {
    if (get().readOnly || !activeSession) return;
    activeSession.undoManager.undo();
  },

  redo: () => {
    if (get().readOnly || !activeSession) return;
    activeSession.undoManager.redo();
  },

  beginNodeDrag: (node) => {
    const { readOnly, nodes } = get();
    if (readOnly || node.type !== 'frame') {
      set({ frameDrag: null });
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
    if (readOnly || !activeSession || !frameDrag || frameDrag.frameId !== node.id) return;

    const dx = node.position.x - frameDrag.lastX;
    const dy = node.position.y - frameDrag.lastY;
    if (dx === 0 && dy === 0) return;

    const { ydoc, yNodes } = activeSession;
    ydoc.transact(() => {
      for (const childId of frameDrag.containedIds) {
        const existing = yNodes.get(childId);
        if (existing) {
          yNodes.set(childId, {
            ...existing,
            position: {
              x: Math.round(existing.position.x + dx),
              y: Math.round(existing.position.y + dy),
            },
          });
        }
      }
    }, LOCAL_ORIGIN);

    set({
      frameDrag: {
        ...frameDrag,
        lastX: node.position.x,
        lastY: node.position.y,
      },
    });
  },

  endNodeDrag: () => {
    set({ frameDrag: null });
  },
}));
