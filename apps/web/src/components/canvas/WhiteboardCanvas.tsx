import { useCallback, useEffect, useRef } from 'react';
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
import { apiFetch } from '../../lib/api';
import {
  parseClipboardPayload,
  toCanvasStateDTO,
  useCanvasStore,
  type FlowNode,
} from '../../store/canvas-store';
import { useThemeStore } from '../../store/theme-store';
import { CanvasToolbar } from './CanvasToolbar';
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

function WhiteboardCanvasInner({ projectId }: { projectId: string }) {
  const { screenToFlowPosition } = useReactFlow();
  const spawnOffsetRef = useRef(0);
  const theme = useThemeStore((s) => s.theme);

  const nodes = useCanvasStore((s) => s.nodes);
  const edges = useCanvasStore((s) => s.edges);
  const readOnly = useCanvasStore((s) => s.readOnly);
  const revision = useCanvasStore((s) => s.revision);
  const onNodesChange = useCanvasStore((s) => s.onNodesChange);
  const onEdgesChange = useCanvasStore((s) => s.onEdgesChange);
  const onConnect = useCanvasStore((s) => s.onConnect);
  const addNode = useCanvasStore((s) => s.addNode);
  const setSaveStatus = useCanvasStore((s) => s.setSaveStatus);
  const beginNodeDrag = useCanvasStore((s) => s.beginNodeDrag);
  const moveNodeDrag = useCanvasStore((s) => s.moveNodeDrag);
  const endNodeDrag = useCanvasStore((s) => s.endNodeDrag);
  const copySelected = useCanvasStore((s) => s.copySelected);
  const pastePayload = useCanvasStore((s) => s.pastePayload);
  const undo = useCanvasStore((s) => s.undo);
  const redo = useCanvasStore((s) => s.redo);

  // Cmd/Ctrl + C, V, D, Z, Shift+Z shortcuts (browser clipboard + Zustand history)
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

      // Escape inside an input blurs back to canvas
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
        // Allow native text copy if user actually highlighted text inside an input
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

  // Debounced auto-save to Postgres JSONB
  useEffect(() => {
    if (readOnly || revision === 0) return;

    const timer = window.setTimeout(async () => {
      const state = useCanvasStore.getState();
      setSaveStatus('saving');
      try {
        await apiFetch(`/api/projects/${projectId}/canvas`, {
          method: 'PATCH',
          body: JSON.stringify(toCanvasStateDTO(state.nodes, state.edges)),
        });
        // Only mark saved if no newer revision occurred while saving
        if (useCanvasStore.getState().revision === state.revision) {
          setSaveStatus('saved');
        }
      } catch {
        setSaveStatus('error');
      }
    }, 700);

    return () => window.clearTimeout(timer);
  }, [projectId, readOnly, revision, setSaveStatus]);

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

  return (
    <div className="h-screen w-screen bg-[#fafafa] dark:bg-[#0f0f12]">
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
        fitView={nodes.length > 0}
        fitViewOptions={{ padding: 0.25, maxZoom: 1 }}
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
      </ReactFlow>

      <CanvasToolbar onSpawnNode={handleSpawnNode} />
    </div>
  );
}

export function WhiteboardCanvas({ projectId }: { projectId: string }) {
  return (
    <ReactFlowProvider>
      <WhiteboardCanvasInner projectId={projectId} />
    </ReactFlowProvider>
  );
}
