'use client'
import { useState } from 'react'
import { CheckIcon, ClipboardIcon } from '@heroicons/react/24/outline'

// A white card of code with a copy button; `//` comment lines are dimmed.
export function CodeBlock(props: { code: string }) {
  const { code } = props
  const [copied, setCopied] = useState(false)
  return (
    <div className="relative rounded-lg border border-gray-200 bg-white">
      <pre
        tabIndex={0}
        className="overflow-x-auto rounded-lg p-4 pr-12 text-[13px] leading-relaxed text-gray-800"
      >
        <code>
          {code.split('\n').map((line, i) => (
            <span key={i} className={line.trim().startsWith('//') ? 'text-gray-500' : undefined}>
              {i > 0 && '\n'}
              {line}
            </span>
          ))}
        </code>
      </pre>
      <button
        type="button"
        aria-label={copied ? 'Copied' : 'Copy code'}
        className="absolute right-2 top-2 rounded-md bg-white p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
        onClick={async () => {
          await navigator.clipboard.writeText(code)
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        }}
      >
        {copied ? (
          <CheckIcon className="h-4 w-4 text-emerald-600" aria-hidden />
        ) : (
          <ClipboardIcon className="h-4 w-4" aria-hidden />
        )}
      </button>
    </div>
  )
}
