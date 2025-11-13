import { MoveLeft, PanelLeftOpenIcon } from 'lucide-react'

export function NoList() {
  const rows = 20
  const cols = 12

  return (
    <div className="relative w-full h-full bg-muted/30 border-l-1 flex items-center justify-center">
      {/* <div
        className="absolute inset-0 pointer-events-none select-none"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
          zIndex: 0,
        }}
      >
        {Array.from({ length: rows }).map((_, r) =>
          Array.from({ length: cols }).map((_, c) => (
            <div
              key={`${r}-${c}`}
              style={{
                borderTop: '1px solid var(--border)',
                borderLeft: '1px solid var(--border)',
              }}
            />
          ))
        )}
      </div> */}

      <div className="relative z-10 text-center space-y-4 bg-background/50 h-full w-full flex flex-col items-center justify-center">
        <p className="text-sm text-gray-400 font-medium">Your workspace is empty</p>
        <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <MoveLeft className="h-4 w-4 text-gray-400" />
          <span className="text-sm text-gray-400 font-medium">
            Start your analysis in the chatbot
          </span>
        </div>
      </div>
    </div>
  )
}
