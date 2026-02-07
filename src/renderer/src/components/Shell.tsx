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
}

function Panel({ title, children, className = '' }: PanelProps) {
  return (
    <div className={`shell-panel ${className}`}>
      <div className="shell-panel-header">
        <span className="shell-panel-title">{title}</span>
      </div>
      <div className="shell-panel-content">{children}</div>
    </div>
  )
}

interface ResizeHandleProps {
  onResize: (delta: number) => void
  position: 'left' | 'right'
}

function ResizeHandle({ onResize, position }: ResizeHandleProps) {
  const handleRef = useRef<HTMLDivElement>(null)
  const isDragging = useRef(false)
  const lastX = useRef(0)

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      isDragging.current = true
      lastX.current = e.clientX
      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'

      const handleMouseMove = (e: MouseEvent) => {
        if (!isDragging.current) return
        const delta = e.clientX - lastX.current
        lastX.current = e.clientX
        onResize(position === 'left' ? delta : -delta)
      }

      const handleMouseUp = () => {
        isDragging.current = false
        document.body.style.cursor = ''
        document.body.style.userSelect = ''
        document.removeEventListener('mousemove', handleMouseMove)
        document.removeEventListener('mouseup', handleMouseUp)
      }

      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
    },
    [onResize, position]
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
  onOpenSettings?: () => void
}

export function Shell({ library, canvas, inspector, onOpenSettings }: ShellProps) {
  const [libraryWidth, setLibraryWidth] = useState(260)
  const [inspectorWidth, setInspectorWidth] = useState(280)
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
        <Panel title="Library" className="shell-panel--library">
          {library}
        </Panel>
        <ResizeHandle onResize={handleLibraryResize} position="left" />
        <Panel title="Canvas" className="shell-panel--canvas">
          {canvas}
        </Panel>
        <ResizeHandle onResize={handleInspectorResize} position="right" />
        <Panel title="Inspector" className="shell-panel--inspector">
          {inspector}
        </Panel>
      </div>
      <style>{`
        .shell-panel--library { width: ${libraryWidth}px; min-width: ${layout.panelMinWidth.library}; }
        .shell-panel--inspector { width: ${inspectorWidth}px; min-width: ${layout.panelMinWidth.inspector}; }
      `}</style>
    </div>
  )
}
