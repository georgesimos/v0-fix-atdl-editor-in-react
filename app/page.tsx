"use client"

import { useState } from "react"
import { FIXatdlParser } from "@/lib/fixatdl-parser"
import type { ParsedFIXatdl, Strategy } from "@/lib/fixatdl-types"
import { FileUploader } from "@/components/file-uploader"
import { FIXatdlEditor } from "@/components/fixatdl-editor"
import { XMLEditor } from "@/components/xml-editor"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"

export default function Home() {
  const [parsedData, setParsedData] = useState<ParsedFIXatdl | null>(null)
  const [selectedStrategy, setSelectedStrategy] = useState<Strategy | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [currentView, setCurrentView] = useState<"form" | "xml">("form")
  const [xmlContent, setXmlContent] = useState<string>("")

  const handleFileLoad = (content: string, filename: string) => {
    console.log("[v0] handleFileLoad called with filename:", filename)
    try {
      const parser = new FIXatdlParser()
      console.log("[v0] Parser created, parsing content...")
      const data = parser.parse(content)
      console.log("[v0] Parsed data:", data)
      console.log("[v0] Number of strategies:", data.strategies.strategyList.length)
      setParsedData(data)
      setXmlContent(content)
      setError(null)

      // Auto-select first strategy if available
      if (data.strategies.strategyList.length > 0) {
        console.log("[v0] Auto-selecting first strategy:", data.strategies.strategyList[0].name)
        setSelectedStrategy(data.strategies.strategyList[0])
      }
    } catch (err) {
      console.error("[v0] Parse error:", err)
      setError(err instanceof Error ? err.message : "Failed to parse FIXatdl file")
      setParsedData(null)
      setSelectedStrategy(null)
    }
  }

  const handleLoadSample = async () => {
    console.log("[v0] Load Sample clicked")
    try {
      const response = await fetch("/sample-strategies.xml")
      console.log("[v0] Fetch response status:", response.status)
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      const content = await response.text()
      console.log("[v0] Loaded XML content length:", content.length)
      handleFileLoad(content, "sample-strategies.xml")
    } catch (err) {
      console.error("[v0] Load Sample error:", err)
      setError(err instanceof Error ? err.message : "Failed to load sample file")
    }
  }

  const handleStrategyChange = (strategyName: string) => {
    const strategy = parsedData?.strategies.strategyList.find((s) => s.name === strategyName)
    if (strategy) {
      setSelectedStrategy(strategy)
    }
  }

  const handleSubmit = (values: Map<string, any>) => {
    console.log("[v0] Order submitted with values:", Object.fromEntries(values))

    // Convert to FIX message format
    const fixMessage: Record<string, any> = {}
    values.forEach((value, paramName) => {
      const param = selectedStrategy?.parameters.find((p) => p.name === paramName)
      if (param?.fixTag) {
        fixMessage[param.fixTag] = value
      }
    })

    if (selectedStrategy) {
      fixMessage["957"] = selectedStrategy.wireValue
    }

    console.log("[v0] FIX message:", fixMessage)
    alert("Order submitted! Check console for details.")
  }

  const handleXmlChange = (newXml: string) => {
    setXmlContent(newXml)
  }

  const handleApplyXml = () => {
    handleFileLoad(xmlContent, "edited.xml")
    setCurrentView("form")
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto py-8 px-4 max-w-7xl">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold mb-2 text-balance">FIXatdl Editor</h1>
            <p className="text-muted-foreground text-pretty">
              Upload and configure algorithmic trading parameters using the FIX Algorithmic Trading Definition Language
            </p>
          </div>
          {parsedData && (
            <div className="flex gap-2 border border-border rounded-lg p-1 bg-muted/50">
              <Button
                onClick={() => setCurrentView("form")}
                variant={currentView === "form" ? "default" : "ghost"}
                size="sm"
              >
                Form View
              </Button>
              <Button
                onClick={() => setCurrentView("xml")}
                variant={currentView === "xml" ? "default" : "ghost"}
                size="sm"
              >
                XML Editor
              </Button>
            </div>
          )}
        </div>

        <div className="space-y-6">
          {!parsedData && (
            <>
              <div className="flex gap-4 items-end">
                <div className="flex-1">
                  <FileUploader onFileLoad={handleFileLoad} />
                </div>
                <Button onClick={handleLoadSample} variant="secondary">
                  Load Sample
                </Button>
              </div>

              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {!error && (
                <div className="border border-border rounded-lg p-6 bg-card">
                  <h2 className="text-xl font-semibold mb-4">Getting Started</h2>
                  <div className="space-y-3 text-sm text-muted-foreground">
                    <p>
                      Upload a FIXatdl XML file or load the sample to begin configuring algorithmic trading parameters.
                    </p>
                    <p>This editor supports:</p>
                    <ul className="list-disc list-inside space-y-1 ml-4">
                      <li>Multiple control types (text fields, dropdowns, sliders, checkboxes, etc.)</li>
                      <li>Dynamic validation rules and parameter constraints</li>
                      <li>State-based control visibility and enablement</li>
                      <li>FIX message generation from configured parameters</li>
                      <li>XML editor for direct file editing</li>
                    </ul>
                  </div>
                </div>
              )}
            </>
          )}

          {parsedData && currentView === "form" && (
            <>
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {parsedData.strategies.strategyList.length > 1 && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Select Strategy</label>
                  <select
                    value={selectedStrategy?.name}
                    onChange={(e) => handleStrategyChange(e.target.value)}
                    className="w-full px-3 py-2 border border-border rounded-md bg-background"
                  >
                    {parsedData.strategies.strategyList.map((strategy) => (
                      <option key={strategy.name} value={strategy.name}>
                        {strategy.uiRep}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {selectedStrategy && <FIXatdlEditor strategy={selectedStrategy} onSubmit={handleSubmit} />}
              <pre> { JSON.stringify(parsedData, null, 4)}</pre>
            </>
          )}

          {parsedData && currentView === "xml" && (
            <div className="h-[calc(100vh-250px)] border border-border rounded-lg overflow-hidden">
              <XMLEditor value={xmlContent} onChange={handleXmlChange} onApply={handleApplyXml} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
