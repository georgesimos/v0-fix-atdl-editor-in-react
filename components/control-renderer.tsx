"use client"

import { useEffect, useState } from "react"
import type { Control, Parameter } from "@/lib/fixatdl-types"
import type { FIXatdlValidator } from "@/lib/fixatdl-validator"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { HelpCircle } from "lucide-react"

interface ControlRendererProps {
  control: Control
  parameter?: Parameter
  value: any
  onChange: (value: any) => void
  validator: FIXatdlValidator
  allValues: Map<string, any>
}

export function ControlRenderer({ control, parameter, value, onChange, validator, allValues }: ControlRendererProps) {
  const [isVisible, setIsVisible] = useState(true)
  const [isEnabled, setIsEnabled] = useState(true)
  const [computedValue, setComputedValue] = useState<any>(undefined)

  useEffect(() => {
    if (control.stateRules) {
      let newVisible = true
      let newEnabled = true
      let newValue: any = undefined

      for (const rule of control.stateRules) {
        const ruleResult = validator.evaluateEdit(rule.edit, allValues)

        if (ruleResult) {
          if (rule.visible !== undefined) {
            newVisible = rule.visible
          }
          if (rule.enabled !== undefined) {
            newEnabled = rule.enabled
          }
          if (rule.value !== undefined) {
            newValue = rule.value === "{NULL}" ? null : rule.value
          }
        }
      }

      setIsVisible(newVisible)
      setIsEnabled(newEnabled)

      if (newValue !== undefined && newValue !== computedValue) {
        setComputedValue(newValue)
        if (control.parameterRef) {
          onChange(newValue)
        }
      }
    }
  }, [control.stateRules, allValues, validator, control.parameterRef, onChange, computedValue])

  useEffect(() => {
    if (value === undefined && control.initValue !== undefined && control.parameterRef) {
      onChange(control.initValue)
    }
  }, [control.initValue, control.parameterRef, onChange, value])

  if (!isVisible) {
    return null
  }

  const displayValue = computedValue !== undefined ? (computedValue === null ? "" : computedValue) : value

  const label = control.label || parameter?.name || control.id
  const isRequired = parameter?.use === "required"

  const renderControl = () => {
    switch (control.xsi_type) {
      case "TextField":
        return (
          <Input
            type="text"
            value={displayValue || ""}
            onChange={(e) => onChange(e.target.value)}
            disabled={!isEnabled || control.disableForTemplate}
            placeholder={parameter?.xsi_type}
            className="w-full"
          />
        )

      case "SingleSpinner":
      case "DoubleSpinner":
        return (
          <Input
            type="number"
            value={displayValue || ""}
            onChange={(e) => onChange(e.target.value ? Number(e.target.value) : undefined)}
            disabled={!isEnabled || control.disableForTemplate}
            min={parameter?.minValue}
            max={parameter?.maxValue}
            step={control.xsi_type === "DoubleSpinner" ? "0.01" : "1"}
            className="w-full"
          />
        )

      case "CheckBox":
        return (
          <div className="flex items-center space-x-2">
            <Checkbox
              id={control.id}
              checked={displayValue === true || displayValue === "true"}
              onCheckedChange={(checked) => onChange(checked)}
              disabled={!isEnabled || control.disableForTemplate}
            />
            <Label htmlFor={control.id} className="text-sm font-normal cursor-pointer">
              {label}
            </Label>
          </div>
        )

      case "RadioButton":
      case "RadioButtonList":
        if (!control.listItems || control.listItems.length === 0) {
          return <div className="text-sm text-muted-foreground">No options available</div>
        }
        return (
          <RadioGroup
            value={displayValue || ""}
            onValueChange={onChange}
            disabled={!isEnabled || control.disableForTemplate}
            className="space-y-2"
          >
            {control.listItems.map((item) => (
              <div key={item.enumID} className="flex items-center space-x-2">
                <RadioGroupItem value={item.enumID} id={`${control.id}-${item.enumID}`} />
                <Label htmlFor={`${control.id}-${item.enumID}`} className="text-sm font-normal cursor-pointer">
                  {item.uiRep}
                </Label>
              </div>
            ))}
          </RadioGroup>
        )

      case "DropDownList":
      case "SingleSelectList":
      case "EditableDropDownList":
        if (!control.listItems || control.listItems.length === 0) {
          return <div className="text-sm text-muted-foreground">No options available</div>
        }
        if (control.xsi_type === "EditableDropDownList") {
          return (
            <div className="space-y-2">
              <Select
                value={displayValue || ""}
                onValueChange={onChange}
                disabled={!isEnabled || control.disableForTemplate}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select or enter custom value" />
                </SelectTrigger>
                <SelectContent>
                  {control.listItems.map((item) => (
                    <SelectItem key={item.enumID} value={item.enumID}>
                      {item.uiRep}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                type="text"
                value={displayValue || ""}
                onChange={(e) => onChange(e.target.value)}
                disabled={!isEnabled || control.disableForTemplate}
                placeholder="Or enter custom value"
                className="w-full"
              />
            </div>
          )
        }
        return (
          <Select
            value={displayValue || ""}
            onValueChange={onChange}
            disabled={!isEnabled || control.disableForTemplate}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select an option" />
            </SelectTrigger>
            <SelectContent>
              {control.listItems.map((item) => (
                <SelectItem key={item.enumID} value={item.enumID}>
                  {item.uiRep}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )

      case "MultiSelectList":
        if (!control.listItems || control.listItems.length === 0) {
          return <div className="text-sm text-muted-foreground">No options available</div>
        }
        const selectedValues = Array.isArray(displayValue) ? displayValue : []
        return (
          <div className="space-y-2">
            {control.listItems.map((item) => (
              <div key={item.enumID} className="flex items-center space-x-2">
                <Checkbox
                  id={`${control.id}-${item.enumID}`}
                  checked={selectedValues.includes(item.enumID)}
                  onCheckedChange={(checked) => {
                    const newValues = checked
                      ? [...selectedValues, item.enumID]
                      : selectedValues.filter((v) => v !== item.enumID)
                    onChange(newValues)
                  }}
                  disabled={!isEnabled || control.disableForTemplate}
                />
                <Label htmlFor={`${control.id}-${item.enumID}`} className="text-sm font-normal cursor-pointer">
                  {item.uiRep}
                </Label>
              </div>
            ))}
          </div>
        )

      case "Slider":
        const min = parameter?.minValue ? Number(parameter.minValue) : 0
        const max = parameter?.maxValue ? Number(parameter.maxValue) : 100
        const sliderValue = displayValue !== undefined ? Number(displayValue) : min
        return (
          <div className="space-y-2">
            <Slider
              value={[sliderValue]}
              onValueChange={(values) => onChange(values[0])}
              min={min}
              max={max}
              step={1}
              disabled={!isEnabled || control.disableForTemplate}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{min}</span>
              <span className="font-medium text-foreground">{sliderValue}</span>
              <span>{max}</span>
            </div>
          </div>
        )

      case "Label":
        return <div className="text-sm text-muted-foreground">{control.label || control.initValue}</div>

      case "HiddenField":
        return null

      case "Clock":
        return (
          <div className="space-y-1">
            <Input
              type="time"
              value={displayValue || ""}
              onChange={(e) => onChange(e.target.value)}
              disabled={!isEnabled || control.disableForTemplate}
              className="w-full"
              step="1"
            />
            {(control.localMktTz || parameter?.localMktTz) && (
              <p className="text-xs text-muted-foreground">Timezone: {control.localMktTz || parameter?.localMktTz}</p>
            )}
          </div>
        )

      case "RadioGroup":
        if (!control.listItems || control.listItems.length === 0) {
          return <div className="text-sm text-muted-foreground">No options available</div>
        }
        return (
          <RadioGroup
            value={displayValue || ""}
            onValueChange={onChange}
            disabled={!isEnabled || control.disableForTemplate}
            className={control.orientation === "HORIZONTAL" ? "flex flex-row gap-4" : "space-y-2"}
          >
            {control.listItems.map((item) => (
              <div key={item.enumID} className="flex items-center space-x-2">
                <RadioGroupItem value={item.enumID} id={`${control.id}-${item.enumID}`} />
                <Label htmlFor={`${control.id}-${item.enumID}`} className="text-sm font-normal cursor-pointer">
                  {item.uiRep}
                </Label>
              </div>
            ))}
          </RadioGroup>
        )

      default:
        return <div className="text-sm text-muted-foreground">Unsupported control type: {control.xsi_type}</div>
    }
  }

  if (control.xsi_type === "CheckBox") {
    return (
      <div className="space-y-2">
        {renderControl()}
        {control.tooltip && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <HelpCircle className="h-4 w-4 text-muted-foreground cursor-help inline-block ml-2" />
              </TooltipTrigger>
              <TooltipContent>
                <p className="max-w-xs">{control.tooltip}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
    )
  }

  if (control.xsi_type === "Label" || control.xsi_type === "HiddenField") {
    return renderControl()
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Label htmlFor={control.id} className="text-sm font-medium">
          {label}
          {isRequired && <span className="text-destructive ml-1">*</span>}
        </Label>
        {control.tooltip && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <HelpCircle className="h-4 w-4 text-muted-foreground cursor-help" />
              </TooltipTrigger>
              <TooltipContent>
                <p className="max-w-xs">{control.tooltip}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
      {renderControl()}
      {parameter && (parameter.minValue || parameter.maxValue) && control.xsi_type !== "Slider" && (
        <p className="text-xs text-muted-foreground">
          {parameter.minValue && parameter.maxValue
            ? `Range: ${parameter.minValue} - ${parameter.maxValue}`
            : parameter.minValue
              ? `Min: ${parameter.minValue}`
              : `Max: ${parameter.maxValue}`}
        </p>
      )}
    </div>
  )
}
