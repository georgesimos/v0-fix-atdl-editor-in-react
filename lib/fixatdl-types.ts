// FIXatdl Type Definitions based on FIXatdl 1.2 specification

export type ParameterType =
  | "Int"
  | "Float"
  | "Qty"
  | "Price"
  | "PriceOffset"
  | "Amt"
  | "Percentage"
  | "Char"
  | "Boolean"
  | "String"
  | "MultipleCharValue"
  | "MultipleStringValue"
  | "Currency"
  | "Exchange"
  | "UTCTimestamp"
  | "UTCTimeOnly"
  | "UTCDateOnly"
  | "LocalMktDate"
  | "MonthYear"
  | "Tenor"
  | "Data"
  | "Length"
  | "SeqNum"
  | "NumInGroup"
  | "Country"
  | "Language"
  | "TZTimestamp"
  | "TZTimeOnly"

export type ControlType =
  | "TextField"
  | "SingleSelectList"
  | "MultiSelectList"
  | "Slider"
  | "CheckBox"
  | "RadioButton"
  | "RadioButtonList"
  | "DropDownList"
  | "EditableDropDownList"
  | "Label"
  | "Clock"
  | "SingleSpinner"
  | "DoubleSpinner"
  | "HiddenField"
  | "RadioGroup"

export interface Parameter {
  name: string
  xsi_type: ParameterType
  fixTag?: number
  use: "optional" | "required"
  minValue?: number | string
  maxValue?: number | string
  constValue?: string
  mutableOnCxlRpl?: boolean
  revertOnCxlRpl?: boolean
  definedByFIX?: boolean
  enumPairs?: EnumPair[] // Added enumPairs for parameters with enumerations
  localMktTz?: string // Added timezone support
}

export interface EnumPair {
  enumID: string
  wireValue: string
  description?: string
}

export interface ListItem {
  enumID: string
  uiRep: string
}

export interface Edit {
  id?: string
  field?: string
  field2?: string // Added field2 for comparing two fields
  operator: "EQ" | "NE" | "LT" | "LE" | "GT" | "GE" | "EX" | "NX" // Added EX (exists) and NX (not exists) operators
  value?: string
  value2?: string
  logicOperator?: "AND" | "OR" | "XOR" | "NOT"
  edits?: Edit[]
}

export interface ValidationRule {
  id?: string
  edit: Edit
  errorMessage?: string
}

export interface StateRule {
  id?: string
  enabled?: boolean
  visible?: boolean
  value?: string
  edit: Edit
}

export interface Control {
  id: string
  xsi_type: ControlType
  parameterRef?: string
  label?: string
  initValue?: string
  initValueMode?: string // Added initValueMode for Clock controls
  tooltip?: string
  disableForTemplate?: boolean
  orientation?: "HORIZONTAL" | "VERTICAL"
  listItems?: ListItem[]
  stateRules?: StateRule[]
  localMktTz?: string // Added timezone support for Clock controls
  incrementPolicy?: string // Added incrementPolicy for Spinner controls
}

export interface StrategyPanel {
  title?: string
  collapsed?: boolean
  collapsible?: boolean
  color?: string
  orientation?: "HORIZONTAL" | "VERTICAL"
  controls: Control[]
  panels?: StrategyPanel[] // Added support for nested panels
}

export interface StrategyLayout {
  panels: StrategyPanel[]
}

export interface Region {
  name: string
  inclusion: "Include" | "Exclude"
}

export interface Country {
  countryCode: string
  inclusion: "Include" | "Exclude"
}

export interface Market {
  mic: string
  inclusion: "Include" | "Exclude"
}

export interface SecurityType {
  name: string
  inclusion: "Include" | "Exclude"
}

export interface StrategyFilter {
  regions?: Region[]
  countries?: Country[]
  markets?: Market[]
  securityTypes?: SecurityType[]
}

export interface Strategy {
  name: string
  uiRep: string
  wireValue: string
  fixMsgType?: string
  providerID?: string
  version?: string
  providerSubID?: string
  imageLocation?: string
  filter?: StrategyFilter // Added strategy filter support
  parameters: Parameter[]
  validationRules?: ValidationRule[]
  layout: StrategyLayout
}

export interface Strategies {
  strategyList: Strategy[]
  tag957Support?: boolean
  versionIdentifier?: string
}

export interface ParsedFIXatdl {
  strategies: Strategies
}
