interface StatusBarProps {
  appName: string
  appLabel?: string
  version?: string
  stage?: string
  getContext?: () => Record<string, unknown>
}

export default function StatusBar({
  appName,
  version = '0.5',
  stage = 'Alpha',
}: StatusBarProps) {
  return (
    <div className="fixed bottom-0 inset-x-0 h-6 px-3 flex items-center justify-between bg-surface-page border-t border-border text-caption text-text-tertiary z-30 pointer-events-none">
      <span className="pointer-events-auto">{appName}</span>
      <span className="pointer-events-auto">
        {version} · {stage}
      </span>
    </div>
  )
}
