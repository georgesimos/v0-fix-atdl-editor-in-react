"use client"

import type { StrategyPanel as StrategyPanelType, Parameter } from "@/lib/fixatdl-types"
import type { FIXatdlValidator } from "@/lib/fixatdl-validator"
import { ControlRenderer } from "./control-renderer"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ChevronDown, ChevronUp } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"

interface StrategyPanelProps {
  panel: StrategyPanelType
  parameters: Parameter[]
  values: Map<string, any>
  onChange: (parameterName: string, value: any) => void
  onControlChange: (controlId: string, value: any) => void // Added for helper controls
  validator: FIXatdlValidator
}

export function StrategyPanel({ panel, parameters, values, onChange, onControlChange, validator }: StrategyPanelProps) {
  const [isCollapsed, setIsCollapsed] = useState(panel.collapsed || false)

  const parameterMap = new Map(parameters.map((p) => [p.name, p]))

  return (
    <Card className="w-full">
      {panel.title && (
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <CardTitle className="text-lg font-semibold">{panel.title}</CardTitle>
          {panel.collapsible && (
            <Button variant="ghost" size="sm" onClick={() => setIsCollapsed(!isCollapsed)} className="h-8 w-8 p-0">
              {isCollapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
            </Button>
          )}
        </CardHeader>
      )}
      {!isCollapsed && (
        <CardContent>
          <div
            className={`grid gap-4 ${
              panel.orientation === "HORIZONTAL" ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-3" : "grid-cols-1"
            }`}
          >
            {panel.controls.map((control) => {
              const parameter = control.parameterRef ? parameterMap.get(control.parameterRef) : undefined
              const value = control.parameterRef ? values.get(control.parameterRef) : values.get(control.id) // Support helper controls

              return (
                <ControlRenderer
                  key={control.id}
                  control={control}
                  parameter={parameter}
                  value={value}
                  onChange={(newValue) => {
                    if (control.parameterRef) {
                      onChange(control.parameterRef, newValue)
                    } else {
                      onControlChange(control.id, newValue)
                    }
                  }}
                  validator={validator}
                  allValues={values}
                />
              )
            })}

            {panel.panels &&
              panel.panels.map((nestedPanel, index) => (
                <div key={`panel-${index}`} className="col-span-full">
                  <StrategyPanel
                    panel={nestedPanel}
                    parameters={parameters}
                    values={values}
                    onChange={onChange}
                    onControlChange={onControlChange} // Pass through to nested panels
                    validator={validator}
                  />
                </div>
              ))}
          </div>
        </CardContent>
      )}
    </Card>
  )
}
