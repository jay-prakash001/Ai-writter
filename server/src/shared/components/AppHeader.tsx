import type { ReactNode } from 'react'

export interface AppTab {
  id: string
  label: string
  isDirty?: boolean
}

interface AppHeaderProps {
  iconSrc: string
  iconAlt: string
  tabs: AppTab[]
  activeTabId: string | null
  onTabSelect: (id: string) => void
  onTabClose: (id: string) => void
  onTabReorder: (dragId: string, beforeId: string) => void
  onTabAdd: () => void
  renderActions?: () => ReactNode
}

export function HeaderIconButton({
  label,
  active,
  onClick,
  onMouseDown,
  children,
}: {
  label: string
  active?: boolean
  isMultiTab?: boolean
  onClick: () => void
  onMouseDown?: (e: React.MouseEvent) => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      onMouseDown={onMouseDown}
      className={[
        'w-7 h-7 flex items-center justify-center rounded-sm transition-colors duration-micro',
        active
          ? 'bg-accent-light text-accent'
          : 'text-text-tertiary hover:bg-surface-subtle hover:text-text-secondary',
      ].join(' ')}
    >
      {children}
    </button>
  )
}

export default function AppHeader({
  iconSrc,
  iconAlt,
  tabs,
  activeTabId,
  onTabSelect,
  onTabClose,
  onTabReorder,
  onTabAdd,
  renderActions,
}: AppHeaderProps) {
  return (
    <header className="flex items-center gap-2 px-3 h-11 border-b border-border bg-white shrink-0 select-none">
      <img src={iconSrc} alt={iconAlt} className="w-5 h-5 rounded-sm shrink-0" />

      <div className="flex-1 flex items-center gap-0.5 min-w-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map(tab => (
          <div
            key={tab.id}
            draggable
            onDragStart={e => {
              e.dataTransfer.setData('text/tab-id', tab.id)
              e.dataTransfer.effectAllowed = 'move'
            }}
            onDragOver={e => {
              e.preventDefault()
              e.dataTransfer.dropEffect = 'move'
            }}
            onDrop={e => {
              e.preventDefault()
              const dragId = e.dataTransfer.getData('text/tab-id')
              if (dragId && dragId !== tab.id) onTabReorder(dragId, tab.id)
            }}
            className={[
              'group flex items-center gap-1.5 max-w-[180px] px-2.5 h-7 rounded-sm text-label cursor-pointer',
              tab.id === activeTabId
                ? 'bg-surface-subtle text-text-primary'
                : 'text-text-tertiary hover:bg-surface-subtle/60 hover:text-text-secondary',
            ].join(' ')}
            onClick={() => onTabSelect(tab.id)}
          >
            <span className="truncate flex-1">
              {tab.isDirty ? '• ' : ''}
              {tab.label}
            </span>
            <button
              type="button"
              aria-label={`Close ${tab.label}`}
              className="opacity-0 group-hover:opacity-100 w-4 h-4 flex items-center justify-center rounded text-text-tertiary hover:text-text-primary"
              onClick={e => {
                e.stopPropagation()
                onTabClose(tab.id)
              }}
            >
              ×
            </button>
          </div>
        ))}

        <button
          type="button"
          aria-label="Open file"
          title="Open file"
          onClick={onTabAdd}
          className="w-7 h-7 flex items-center justify-center rounded-sm text-text-tertiary hover:bg-surface-subtle hover:text-text-secondary shrink-0"
        >
          +
        </button>
      </div>

      {renderActions && (
        <div className="flex items-center gap-1.5 shrink-0 pl-2">
          {renderActions()}
        </div>
      )}
    </header>
  )
}
