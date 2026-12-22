import { useCallback, useEffect, useRef, type PointerEvent } from 'react';
import type { CanvasNodeType, ShapeKind } from '@skemic/shared';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type EdgeTypes,
  type NodeTypes,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  parseClipboardPayload,
  useCanvasStore,
  type FlowNode,
} from '../../store/canvas-store';
import { useThemeStore } from '../../store/theme-store';
import { CanvasToolbar } from './CanvasToolbar';
import { CollaboratorCursors } from './CollaboratorCursors';
import { SkemicEdge } from './SkemicEdge';
import { ErdNode } from './nodes/ErdNode';
import { FrameNode } from './nodes/FrameNode';
import { ShapeNode } from './nodes/ShapeNode';
import { StickyNode } from './nodes/StickyNode';
import { TextNode } from './nodes/TextNode';

const nodeTypes: NodeTypes = {
  erd: ErdNode,
  shape: ShapeNode,
  frame: FrameNode,
  sticky: StickyNode,
  text: TextNode,
};

const edgeTypes: EdgeTypes = {
  skemic: SkemicEdge,
};

function WhiteboardCanvasInner() {
  const { screenToFlowPosition, fitView } = useReactFlow();
  const spawnOffsetRef = useRef(0);
  const lastCursorSentRef = useRef(0);
  const didInitialFitRef = useRef(false);
  const theme = useThemeStore((s) => s.theme);

  const nodes = useCanvasStore((s) => s.nodes);
  const edges = useCanvasStore((s) => s.edges);
  const readOnly = useCanvasStore((s) => s.readOnly);
  const synced = useCanvasStore((s) => s.synced);
  const onNodesChange = useCanvasStore((s) => s.onNodesChange);
  const onEdgesChange = useCanvasStore((s) => s.onEdgesChange);
  const onConnect = useCanvasStore((s) => s.onConnect);
  const addNode = useCanvasStore((s) => s.addNode);
  const setCursor = useCanvasStore((s) => s.setCursor);
  const beginNodeDrag = useCanvasStore((s) => s.beginNodeDrag);
  const moveNodeDrag = useCanvasStore((s) => s.moveNodeDrag);
  const endNodeDrag = useCanvasStore((s) => s.endNodeDrag);
  const copySelected = useCanvasStore((s) => s.copySelected);
  const pastePayload = useCanvasStore((s) => s.pastePayload);
  const undo = useCanvasStore((s) => s.undo);
  const redo = useCanvasStore((s) => s.redo);

  // Fit viewport once after initial Yjs sync completes
  useEffect(() => {
    if (synced && !didInitialFitRef.current && useCanvasStore.getState().nodes.length > 0) {
      didInitialFitRef.current = true;
      window.requestAnimationFrame(() => {
        fitView({ padding: 0.25, maxZoom: 1 });
      });
    }
  }, [synced, fitView]);

  // Cmd/Ctrl + C, V, D, Z, Shift+Z shortcuts (browser clipboard + Y.UndoManager)
  useEffect(() => {
    function getEditableTarget(): HTMLInputElement | HTMLTextAreaElement | HTMLElement | null {
      const el = document.activeElement as HTMLElement | null;
      if (!el) return null;
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable) {
        return el;
      }
      return null;
    }

    function hasTextSelection(el: HTMLElement): boolean {
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        return (el.selectionStart ?? 0) !== (el.selectionEnd ?? 0);
      }
      return Boolean(window.getSelection()?.toString());
    }

    async function handleKeyDown(e: KeyboardEvent) {
      const editable = getEditableTarget();

      if (e.key === 'Escape' && editable) {
        editable.blur();
        return;
      }

      if (!(e.metaKey || e.ctrlKey)) return;

      const key = e.key.toLowerCase();

      if (key === 'z') {
        if (editable) return;
        if (useCanvasStore.getState().readOnly) return;
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }

      if (key === 'y') {
        if (editable) return;
        if (useCanvasStore.getState().readOnly) return;
        e.preventDefault();
        redo();
        return;
      }

      if (key === 'c') {
        if (editable && hasTextSelection(editable)) return;
        const payload = copySelected();
        if (!payload) return;
        e.preventDefault();
        try {
          await navigator.clipboard.writeText(JSON.stringify(payload));
        } catch {
          // In-memory Zustand clipboard still holds the payload
        }
      } else if (key === 'v') {
        if (editable) return;
        if (useCanvasStore.getState().readOnly) return;
        e.preventDefault();
        let external = null;
        try {
          const text = await navigator.clipboard.readText();
          external = parseClipboardPayload(text);
        } catch {
          // Fall back to in-memory Zustand clipboard
        }
        pastePayload(external);
      } else if (key === 'd') {
        if (editable) return;
        if (useCanvasStore.getState().readOnly) return;
        const payload = copySelected();
        if (!payload) return;
        e.preventDefault();
        pastePayload(payload);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [copySelected, pastePayload, undo, redo]);

  const handleSpawnNode = useCallback(
    (type: CanvasNodeType, options?: { shapeKind?: ShapeKind }) => {
      const offset = (spawnOffsetRef.current % 5) * 28;
      spawnOffsetRef.current += 1;

      const center = screenToFlowPosition({
        x: window.innerWidth / 2 + offset - 60,
        y: window.innerHeight / 2 + offset - 40,
      });

      addNode(type, center, options);
    },
    [addNode, screenToFlowPosition],
  );

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      const now = performance.now();
      if (now - lastCursorSentRef.current < 35) return;
      lastCursorSentRef.current = now;
      const flowPos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      setCursor({ x: Math.round(flowPos.x), y: Math.round(flowPos.y) });
    },
    [screenToFlowPosition, setCursor],
  );

  const handlePointerLeave = useCallback(() => {
    setCursor(null);
  }, [setCursor]);

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="h-screen w-screen bg-[#fafafa] dark:bg-[#0f0f12]"
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeDragStart={(_e, node) => beginNodeDrag(node as FlowNode)}
        onNodeDrag={(_e, node) => moveNodeDrag(node as FlowNode)}
        onNodeDragStop={() => endNodeDrag()}
        nodesDraggable={!readOnly}
        nodesConnectable={!readOnly}
        elementsSelectable={true}
        deleteKeyCode={readOnly ? null : ['Backspace', 'Delete']}
        connectionMode={ConnectionMode.Loose}
        proOptions={{ hideAttribution: true }}
        defaultEdgeOptions={{
          type: 'skemic',
        }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={26}
          size={3.5}
          color={theme === 'dark' ? '#26262e' : '#e2e2e7'}
        />
        <Controls
          position="bottom-left"
          showInteractive={false}
          className="!overflow-hidden !rounded-xl !border !border-neutral-200/80 !bg-white/95 !shadow-xs dark:!border-neutral-800 dark:!bg-[#18181d]/95"
        />
        <CollaboratorCursors />
      </ReactFlow>

      <CanvasToolbar onSpawnNode={handleSpawnNode} />
    </div>
  );
}

export function WhiteboardCanvas() {
  return (
    <ReactFlowProvider>
      <WhiteboardCanvasInner />
    </ReactFlowProvider>
  );
}
