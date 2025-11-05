"use client"

import { useState, useCallback } from "react"
import type { Strategy } from "@/lib/fixatdl-types"

interface FormState {
  values: Map<string, any>
  touched: Set<string>
  errors: Map<string, string>
}

export function useFormState(strategy: Strategy) {
  const [state, setState] = useState<FormState>({
    values: new Map(),
    touched: new Set(),
    errors: new Map(),
  })

  const initializeDefaults = useCallback(() => {
    const newValues = new Map<string, any>()

    strategy.layout.panels.forEach((panel) => {
      panel.controls.forEach((control) => {
        if (control.initValue !== undefined && control.parameterRef) {
          newValues.set(control.parameterRef, control.initValue)
        }
      })
    })

    strategy.parameters.forEach((param) => {
      if (param.constValue !== undefined) {
        newValues.set(param.name, param.constValue)
      }
    })

    setState((prev) => ({ ...prev, values: newValues }))
  }, [strategy])

  const setValue = useCallback((parameterName: string, value: any) => {
    setState((prev) => {
      const newValues = new Map(prev.values)
      newValues.set(parameterName, value)

      const newTouched = new Set(prev.touched)
      newTouched.add(parameterName)

      return {
        ...prev,
        values: newValues,
        touched: newTouched,
      }
    })
  }, [])

  const setError = useCallback((parameterName: string, error: string | null) => {
    setState((prev) => {
      const newErrors = new Map(prev.errors)
      if (error) {
        newErrors.set(parameterName, error)
      } else {
        newErrors.delete(parameterName)
      }
      return { ...prev, errors: newErrors }
    })
  }, [])

  const reset = useCallback(() => {
    setState({
      values: new Map(),
      touched: new Set(),
      errors: new Map(),
    })
    initializeDefaults()
  }, [initializeDefaults])

  return {
    values: state.values,
    touched: state.touched,
    errors: state.errors,
    setValue,
    setError,
    reset,
    initializeDefaults,
  }
}
