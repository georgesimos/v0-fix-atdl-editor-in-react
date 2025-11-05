"use client"

import { useState, useCallback, useEffect } from "react"
import type { Strategy, StrategyPanel as StrategyPanelType } from "@/lib/fixatdl-types"
import { FIXatdlValidator } from "@/lib/fixatdl-validator"
import { StrategyPanel } from "./strategy-panel"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { AlertCircle, CheckCircle2, RotateCcw, Send, FileCode } from "lucide-react"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"

interface FIXatdlEditorProps {
  strategy: Strategy
  onSubmit?: (values: Map<string, any>) => void
}

export function FIXatdlEditor({ strategy, onSubmit }: FIXatdlEditorProps) {
  const [values, setValues] = useState<Map<string, any>>(new Map())
  const [validator] = useState(() => new FIXatdlValidator(strategy.parameters))
  const [validationResult, setValidationResult] = useState<{
    valid: boolean
    errors: string[]
  } | null>(null)
  const [fixMessage, setFixMessage] = useState<Record<string, any> | null>(null)

  const collectInitialValues = useCallback((panel: StrategyPanelType, valuesMap: Map<string, any>) => {
    panel.controls.forEach((control) => {
      if (control.initValue !== undefined) {
        const key = control.parameterRef || control.id
        valuesMap.set(key, control.initValue)
      }
    })

    if (panel.panels) {
      panel.panels.forEach((nestedPanel) => {
        collectInitialValues(nestedPanel, valuesMap)
      })
    }
  }, [])

  useEffect(() => {
    const initialValues = new Map<string, any>()

    strategy.layout.panels.forEach((panel) => {
      collectInitialValues(panel, initialValues)
    })

    strategy.parameters.forEach((param) => {
      if (param.constValue !== undefined) {
        initialValues.set(param.name, param.constValue)
      }
    })

    setValues(initialValues)
  }, [strategy, collectInitialValues])

  const handleChange = useCallback(
    (parameterName: string, value: any) => {
      const newValues = new Map(values)
      newValues.set(parameterName, value)
      setValues(newValues)
      validator.setValue(parameterName, value)

      if (validationResult) {
        setValidationResult(null)
      }
    },
    [values, validator, validationResult],
  )

  const handleControlChange = useCallback(
    (controlId: string, value: any) => {
      const newValues = new Map(values)
      newValues.set(controlId, value)
      setValues(newValues)

      if (validationResult) {
        setValidationResult(null)
      }
    },
    [values, validationResult],
  )

  const handleValidate = () => {
    const result = validator.validateAll(strategy.validationRules || [])
    setValidationResult(result)
    return result
  }

  const generateFixMessage = useCallback(() => {
    const message: Record<string, any> = {}

    values.forEach((value, paramName) => {
      const param = strategy.parameters.find((p) => p.name === paramName)
      if (param?.fixTag) {
        message[param.fixTag] = value
      }
    })

    message["957"] = strategy.wireValue

    setFixMessage(message)
    return message
  }, [values, strategy])

  const handleSubmit = () => {
    const result = handleValidate()
    if (result.valid) {
      const message = generateFixMessage()
      if (onSubmit) {
        onSubmit(values)
      }
    }
  }

  const handleReset = () => {
    const initialValues = new Map<string, any>()

    strategy.layout.panels.forEach((panel) => {
      collectInitialValues(panel, initialValues)
    })

    strategy.parameters.forEach((param) => {
      if (param.constValue !== undefined) {
        initialValues.set(param.name, param.constValue)
      }
    })

    setValues(initialValues)
    setValidationResult(null)
    setFixMessage(null)
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">{strategy.uiRep}</CardTitle>
          <CardDescription>
            Strategy: {strategy.name} | Wire Value: {strategy.wireValue}
            {strategy.version && ` | Version: ${strategy.version}`}
          </CardDescription>
        </CardHeader>
      </Card>

      {validationResult && (
        <Alert variant={validationResult.valid ? "default" : "destructive"}>
          {validationResult.valid ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
          <AlertTitle>{validationResult.valid ? "Validation Passed" : "Validation Failed"}</AlertTitle>
          {!validationResult.valid && (
            <AlertDescription>
              <ul className="list-disc list-inside space-y-1 mt-2">
                {validationResult.errors.map((error, index) => (
                  <li key={index}>{error}</li>
                ))}
              </ul>
            </AlertDescription>
          )}
        </Alert>
      )}

      <div className="space-y-4">
        {strategy.layout.panels.map((panel, index) => (
          <StrategyPanel
            key={index}
            panel={panel}
            parameters={strategy.parameters}
            values={values}
            onChange={handleChange}
            onControlChange={handleControlChange} // Pass helper control handler
            validator={validator}
          />
        ))}
      </div>

      <div className="flex gap-4 flex-wrap">
        <Button onClick={handleValidate} variant="outline">
          <CheckCircle2 className="h-4 w-4 mr-2" />
          Validate
        </Button>
        <Button onClick={handleReset} variant="outline">
          <RotateCcw className="h-4 w-4 mr-2" />
          Reset
        </Button>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline" onClick={generateFixMessage}>
              <FileCode className="h-4 w-4 mr-2" />
              View FIX Message
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>FIX Message</DialogTitle>
              <DialogDescription>Generated FIX message from current parameter values</DialogDescription>
            </DialogHeader>
            <ScrollArea className="h-[400px] w-full rounded-md border p-4">
              <pre className="text-sm">
                <code>{JSON.stringify(fixMessage, null, 2)}</code>
              </pre>
            </ScrollArea>
          </DialogContent>
        </Dialog>
        <Button onClick={handleSubmit}>
          <Send className="h-4 w-4 mr-2" />
          Submit Order
        </Button>
      </div>
    </div>
  )
}
