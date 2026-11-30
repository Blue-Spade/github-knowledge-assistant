'use client';

interface FileChipsProps {
  files: string[];
  label?: string;
  onSelect?: (file: string) => void;
}

export default function FileChips({ files, label, onSelect }: FileChipsProps) {
  if (!files.length) return null;
  return (
    <div className="w-full space-y-2">
      {label && <p className="text-xs text-muted-foreground">{label}</p>}
      <div className="flex flex-wrap gap-1.5">
        {files.map(file => (
          <button
            key={file}
            onClick={() => onSelect?.(file)}
            className="px-2 py-1 text-xs rounded-md bg-muted border border-border text-foreground hover:border-primary hover:text-primary transition-colors font-mono"
          >
            {file.split('/').pop() || file}
          </button>
        ))}
      </div>
    </div>
  );
}
