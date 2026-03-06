// Three-pane application shell: Library | Canvas | Inspector
// E1-S1.3-T03: Primary three-pane shell layout with responsive behavior

import { useState, useRef, useCallback, type ReactNode } from 'react'
import { useTheme } from '../theme/ThemeProvider'
import { layout, spacing, typography, radius, motion } from '../theme/tokens'
import './Shell.css'

interface PanelProps {
  title: string
  children: ReactNode
  className?: string
  headerAction?: ReactNode
  footerAction?: ReactNode
  hideTitle?: boolean
}

function Panel({
  title,
  children,
  className = '',
  headerAction,
  footerAction,
  hideTitle = false,
}: PanelProps) {
  return (
    <div className={`shell-panel ${className}`}>
      <div className="shell-panel-header">
        {!hideTitle && <span className="shell-panel-title">{title}</span>}
        {headerAction}
      </div>
      <div className="shell-panel-content">{children}</div>
      {footerAction && <div className="shell-panel-footer">{footerAction}</div>}
    </div>
  )
}

interface ResizeHandleProps {
  onResize: (delta: number) => void
  position: 'left' | 'right'
  onDragStateChange?: (isDragging: boolean) => void
}

function ResizeHandle({ onResize, position, onDragStateChange }: ResizeHandleProps) {
  const handleRef = useRef<HTMLDivElement>(null)
  const isDragging = useRef(false)
  const lastX = useRef(0)
  const pendingDelta = useRef(0)
  const rafId = useRef<number | null>(null)

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      isDragging.current = true
      lastX.current = e.clientX
      pendingDelta.current = 0
      onDragStateChange?.(true)
      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'

      const handleMouseMove = (e: MouseEvent) => {
        if (!isDragging.current) return
        const delta = e.clientX - lastX.current
        lastX.current = e.clientX
        pendingDelta.current += position === 'left' ? delta : -delta

        if (rafId.current === null) {
          rafId.current = window.requestAnimationFrame(() => {
            if (pendingDelta.current !== 0) {
              onResize(pendingDelta.current)
              pendingDelta.current = 0
            }
            rafId.current = null
          })
        }
      }

      const handleMouseUp = () => {
        isDragging.current = false
        if (rafId.current !== null) {
          window.cancelAnimationFrame(rafId.current)
          rafId.current = null
        }
        if (pendingDelta.current !== 0) {
          onResize(pendingDelta.current)
          pendingDelta.current = 0
        }
        document.body.style.cursor = ''
        document.body.style.userSelect = ''
        onDragStateChange?.(false)
        document.removeEventListener('mousemove', handleMouseMove)
        document.removeEventListener('mouseup', handleMouseUp)
      }

      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
    },
    [onDragStateChange, onResize, position]
  )

  return (
    <div
      ref={handleRef}
      className={`shell-resize-handle shell-resize-handle--${position}`}
      onMouseDown={handleMouseDown}
    />
  )
}

interface ShellProps {
  library: ReactNode
  canvas: ReactNode
  inspector: ReactNode
  libraryHeaderAction?:
    | ReactNode
    | ((args: { isLibraryCollapsed: boolean; setLibraryCollapsed: (collapsed: boolean) => void }) => ReactNode)
  onOpenSettings?: () => void
}

export function Shell({ library, canvas, inspector, libraryHeaderAction, onOpenSettings }: ShellProps) {
  const [libraryWidth, setLibraryWidth] = useState(260)
  const [inspectorWidth, setInspectorWidth] = useState(280)
  const [isLibraryCollapsed, setIsLibraryCollapsed] = useState(false)
  const [isLibraryResizing, setIsLibraryResizing] = useState(false)
  const [isInspectorCollapsed, setIsInspectorCollapsed] = useState(false)
  const [isInspectorResizing, setIsInspectorResizing] = useState(false)
  const { mode, toggleMode } = useTheme()

  const handleLibraryResize = useCallback((delta: number) => {
    setLibraryWidth((w) => Math.max(200, Math.min(400, w + delta)))
  }, [])

  const handleInspectorResize = useCallback((delta: number) => {
    setInspectorWidth((w) => Math.max(220, Math.min(400, w + delta)))
  }, [])

  return (
    <div className="shell">
      <div className="shell-titlebar">
        <div className="shell-titlebar-drag" />
        <div className="shell-titlebar-actions">
          <button
            className="shell-theme-toggle"
            onClick={onOpenSettings}
            title="Settings"
          >
            {'\u2699'}
          </button>
          <button
            className="shell-theme-toggle"
            onClick={toggleMode}
            title={`Switch to ${mode === 'dark' ? 'light' : 'dark'} theme`}
          >
            {mode === 'dark' ? '\u2600' : '\u263E'}
          </button>
        </div>
      </div>
      <div className="shell-panels">
        <Panel
          title="Library"
          className={`shell-panel--library ${isLibraryCollapsed ? 'shell-panel--library-collapsed' : ''} ${isLibraryResizing ? 'shell-panel--library-resizing' : ''}`}
          hideTitle={isLibraryCollapsed}
          headerAction={
            typeof libraryHeaderAction === 'function'
              ? libraryHeaderAction({
                  isLibraryCollapsed,
                  setLibraryCollapsed: (collapsed: boolean) => setIsLibraryCollapsed(collapsed),
                })
              : libraryHeaderAction
          }
          footerAction={
            <button
              className={`shell-panel-toggle ${isLibraryCollapsed ? 'shell-panel-toggle--collapsed' : ''}`}
              onClick={() => setIsLibraryCollapsed((v) => !v)}
              title={isLibraryCollapsed ? 'Expand library' : 'Collapse library'}
              aria-label={isLibraryCollapsed ? 'Expand library' : 'Collapse library'}
            >
              <span className="shell-panel-toggle-icon" aria-hidden="true">
                <span className="shell-panel-toggle-bars" />
                <span className="shell-panel-toggle-chevron" />
              </span>
            </button>
          }
        >
          {library}
        </Panel>
        {!isLibraryCollapsed && (
          <ResizeHandle
            onResize={handleLibraryResize}
            position="left"
            onDragStateChange={setIsLibraryResizing}
          />
        )}
        <Panel title="Canvas" className="shell-panel--canvas">
          {canvas}
        </Panel>
        {!isInspectorCollapsed && (
          <ResizeHandle
            onResize={handleInspectorResize}
            position="right"
            onDragStateChange={setIsInspectorResizing}
          />
        )}
        <Panel
          title="Inspector"
          className={`shell-panel--inspector ${isInspectorCollapsed ? 'shell-panel--inspector-collapsed' : ''} ${isInspectorResizing ? 'shell-panel--inspector-resizing' : ''}`}
          hideTitle={isInspectorCollapsed}
          footerAction={
            <button
              className={`shell-panel-toggle shell-panel-toggle--reverse ${isInspectorCollapsed ? 'shell-panel-toggle--collapsed' : ''}`}
              onClick={() => setIsInspectorCollapsed((value) => !value)}
              title={isInspectorCollapsed ? 'Expand inspector' : 'Collapse inspector'}
              aria-label={isInspectorCollapsed ? 'Expand inspector' : 'Collapse inspector'}
            >
              <span className="shell-panel-toggle-icon" aria-hidden="true">
                <span className="shell-panel-toggle-bars" />
                <span className="shell-panel-toggle-chevron" />
              </span>
            </button>
          }
        >
          {inspector}
        </Panel>
      </div>
      <style>{`
        .shell-panel--library { width: ${isLibraryCollapsed ? 44 : libraryWidth}px; min-width: ${isLibraryCollapsed ? 44 : layout.panelMinWidth.library}; }
        .shell-panel--inspector { width: ${isInspectorCollapsed ? 44 : inspectorWidth}px; min-width: ${isInspectorCollapsed ? 44 : layout.panelMinWidth.inspector}; }
      `}</style>
    </div>
  )
}
