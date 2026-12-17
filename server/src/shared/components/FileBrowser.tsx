import LocalFileBrowser from '../../components/FileBrowser'

interface SharedFileBrowserProps {
  isOpen: boolean
  onClose: () => void
  onSelect: (path: string) => void
  mode?: string
  browseEndpoint?: string
  extensions?: string[]
  allowCreate?: boolean
  createEndpoint?: string
  storagePrefix?: string
}

/** Adapter around the local FileBrowser for the old @shared prop names. */
export default function FileBrowser({ isOpen, onClose, onSelect }: SharedFileBrowserProps) {
  return (
    <LocalFileBrowser
      isOpen={isOpen}
      onClose={onClose}
      onOpenFile={onSelect}
    />
  )
}
