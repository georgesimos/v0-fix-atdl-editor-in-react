import type { Edit, ValidationRule, Parameter } from "./fixatdl-types"

export class FIXatdlValidator {
  private parameters: Map<string, Parameter>
  private values: Map<string, any>
  private systemFields: Map<string, any> // Added system fields for FIX fields

  constructor(parameters: Parameter[]) {
    this.parameters = new Map(parameters.map((p) => [p.name, p]))
    this.values = new Map()
    this.systemFields = new Map() // Initialize system fields
  }

  setSystemField(fieldName: string, value: any) {
    this.systemFields.set(fieldName, value)
  }

  setValue(parameterName: string, value: any) {
    if (value === "{NULL}" || value === null || value === undefined || value === "") {
      this.values.delete(parameterName)
    } else {
      this.values.set(parameterName, value)
    }
  }

  getValue(parameterName: string): any {
    return this.values.get(parameterName)
  }

  validateAll(rules: ValidationRule[]): { valid: boolean; errors: string[] } {
    const errors: string[] = []

    // Check required parameters
    this.parameters.forEach((param, name) => {
      if (param.use === "required" && !this.values.has(name)) {
        errors.push(`${name} is required`)
      }
    })

    // Check validation rules
    rules.forEach((rule) => {
      if (!this.evaluateEdit(rule.edit)) {
        errors.push(rule.errorMessage || `Validation failed for rule ${rule.id}`)
      }
    })

    // Check parameter constraints
    this.values.forEach((value, name) => {
      const param = this.parameters.get(name)
      if (param) {
        const error = this.validateParameter(param, value)
        if (error) {
          errors.push(error)
        }
      }
    })

    return {
      valid: errors.length === 0,
      errors,
    }
  }

  validateParameter(param: Parameter, value: any): string | null {
    if (value === null || value === undefined || value === "") {
      if (param.use === "required") {
        return `${param.name} is required`
      }
      return null
    }

    // Type-specific validation
    switch (param.xsi_type) {
      case "Int":
      case "Qty":
        if (!Number.isInteger(Number(value))) {
          return `${param.name} must be an integer`
        }
        break
      case "Float":
      case "Price":
      case "PriceOffset":
      case "Amt":
      case "Percentage":
        if (isNaN(Number(value))) {
          return `${param.name} must be a number`
        }
        break
      case "Boolean":
        if (typeof value !== "boolean" && value !== "true" && value !== "false") {
          return `${param.name} must be a boolean`
        }
        break
    }

    // Range validation
    if (param.minValue !== undefined) {
      const numValue = Number(value)
      const minValue = Number(param.minValue)
      if (!isNaN(numValue) && !isNaN(minValue) && numValue < minValue) {
        return `${param.name} must be at least ${param.minValue}`
      }
    }

    if (param.maxValue !== undefined) {
      const numValue = Number(value)
      const maxValue = Number(param.maxValue)
      if (!isNaN(numValue) && !isNaN(maxValue) && numValue > maxValue) {
        return `${param.name} must be at most ${param.maxValue}`
      }
    }

    return null
  }

  evaluateEdit(edit: Edit, externalValues?: Map<string, any>): boolean {
    const valuesToUse = externalValues || this.values

    // Handle compound edits with logic operators
    if (edit.edits && edit.edits.length > 0) {
      const results = edit.edits.map((e) => this.evaluateEdit(e, valuesToUse))

      switch (edit.logicOperator) {
        case "AND":
          return results.every((r) => r)
        case "OR":
          return results.some((r) => r)
        case "XOR":
          return results.filter((r) => r).length === 1
        case "NOT":
          return !results[0]
        default:
          return results.every((r) => r)
      }
    }

    // Simple field comparison
    if (!edit.field) {
      return true
    }

    const fieldValue = edit.field.startsWith("FIX_") ? this.systemFields.get(edit.field) : valuesToUse.get(edit.field)

    const compareValue = edit.field2
      ? edit.field2.startsWith("FIX_")
        ? this.systemFields.get(edit.field2)
        : valuesToUse.get(edit.field2)
      : edit.value

    if (edit.operator === "EX") {
      return fieldValue !== undefined && fieldValue !== null && fieldValue !== ""
    }
    if (edit.operator === "NX") {
      return fieldValue === undefined || fieldValue === null || fieldValue === ""
    }

    if (fieldValue === undefined || fieldValue === null || fieldValue === "") {
      return edit.operator === "NE"
    }

    const numFieldValue = Number(fieldValue)
    const numCompareValue = Number(compareValue)

    switch (edit.operator) {
      case "EQ":
        return fieldValue == compareValue
      case "NE":
        return fieldValue != compareValue
      case "LT":
        return !isNaN(numFieldValue) && !isNaN(numCompareValue) && numFieldValue < numCompareValue
      case "LE":
        return !isNaN(numFieldValue) && !isNaN(numCompareValue) && numFieldValue <= numCompareValue
      case "GT":
        return !isNaN(numFieldValue) && !isNaN(numCompareValue) && numFieldValue > numCompareValue
      case "GE":
        return !isNaN(numFieldValue) && !isNaN(numCompareValue) && numFieldValue >= numCompareValue
      default:
        return true
    }
  }
}
