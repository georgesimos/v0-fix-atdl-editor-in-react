"use client"

import { useRef } from "react"
import Editor, { type Monaco } from "@monaco-editor/react"
import { Button } from "@/components/ui/button"

interface XMLEditorProps {
  value: string
  onChange: (value: string) => void
  onApply: () => void
}

export function XMLEditor({ value, onChange, onApply }: XMLEditorProps) {
  const editorRef = useRef<any>(null)
  const monacoRef = useRef<Monaco | null>(null)

  function handleEditorDidMount(editor: any, monaco: Monaco) {
    editorRef.current = editor
    monacoRef.current = monaco

    // Configure XML language features
    monaco.languages.xml?.xmlDefaults.setOptions({
      validate: true,
      format: {
        enabled: true,
      },
    })
  }

  function handleFormat() {
    if (editorRef.current) {
      editorRef.current.getAction("editor.action.formatDocument")?.run()
    }
  }

  function handleDownload() {
    const blob = new Blob([value], { type: "application/xml" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "fixatdl-strategy.xml"
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  function handleUpload() {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = ".xml"
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0]
      if (file) {
        const reader = new FileReader()
        reader.onload = (event) => {
          const content = event.target?.result as string
          onChange(content)
        }
        reader.readAsText(file)
      }
    }
    input.click()
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between p-4 border-b border-border bg-card">
        <h2 className="text-lg font-semibold">XML Editor</h2>
        <div className="flex gap-2">
          <Button onClick={handleUpload} variant="secondary" size="sm">
            Upload
          </Button>
          <Button onClick={handleDownload} variant="secondary" size="sm">
            Download
          </Button>
          <Button onClick={handleFormat} variant="secondary" size="sm">
            Format
          </Button>
          <Button onClick={onApply} size="sm">
            Apply Changes
          </Button>
        </div>
      </div>
      <div className="flex-1">
        <Editor
          height="100%"
          defaultLanguage="xml"
          value={value}
          onChange={(value) => onChange(value || "")}
          onMount={handleEditorDidMount}
          theme="vs-light"
          options={{
            minimap: { enabled: true },
            fontSize: 14,
            lineNumbers: "on",
            rulers: [80, 120],
            wordWrap: "on",
            formatOnPaste: true,
            formatOnType: true,
            autoIndent: "full",
            tabSize: 2,
            scrollBeyondLastLine: false,
          }}
        />
      </div>
    </div>
  )
}
