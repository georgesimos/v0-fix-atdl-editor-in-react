"use client"

import { useState, useEffect, useMemo } from "react"
import type { Control } from "@/lib/fixatdl-types"
import type { FIXatdlValidator } from "@/lib/fixatdl-validator"

interface ControlState {
  isVisible: boolean
  isEnabled: boolean
  computedValue: any
}

export function useControlState(
  control: Control,
  allValues: Map<string, any>,
  validator: FIXatdlValidator,
): ControlState {
  const [state, setState] = useState<ControlState>({
    isVisible: true,
    isEnabled: true,
    computedValue: undefined,
  })

  const stateRules = useMemo(() => control.stateRules || [], [control.stateRules])

  useEffect(() => {
    if (stateRules.length === 0) {
      return
    }

    const newState: ControlState = {
      isVisible: true,
      isEnabled: true,
      computedValue: undefined,
    }

    for (const rule of stateRules) {
      const ruleResult = validator.evaluateEdit(rule.edit, allValues)

      if (ruleResult) {
        if (rule.visible !== undefined) {
          newState.isVisible = rule.visible
        }
        if (rule.enabled !== undefined) {
          newState.isEnabled = rule.enabled
        }
        if (rule.value !== undefined) {
          newState.computedValue = rule.value
        }
      }
    }

    setState(newState)
  }, [stateRules, allValues, validator])

  return state
}
