import type {
  ParsedFIXatdl,
  Strategy,
  Parameter,
  Control,
  StrategyPanel,
  ValidationRule,
  Edit,
  EnumPair,
} from "./fixatdl-types"

export class FIXatdlParser {
  private parser: DOMParser

  constructor() {
    this.parser = new DOMParser()
  }

  parse(xmlString: string): ParsedFIXatdl {
    const xmlDoc = this.parser.parseFromString(xmlString, "text/xml")

    // Check for parsing errors
    const parserError = xmlDoc.querySelector("parsererror")
    if (parserError) {
      throw new Error(`XML parsing error: ${parserError.textContent}`)
    }

    const strategies = this.parseStrategies(xmlDoc)

    console.log("[v0] strategies:", Object.fromEntries(strategies))


    return {
      strategies: {
        strategyList: strategies,
        tag957Support: xmlDoc.documentElement.getAttribute("tag957Support") === "true",
        versionIdentifier: xmlDoc.documentElement.getAttribute("versionIdentifier") || undefined,
      },
    }
  }

  private parseStrategies(xmlDoc: Document): Strategy[] {
    const strategyElements = xmlDoc.querySelectorAll("Strategy")
    const strategies: Strategy[] = []

    strategyElements.forEach((strategyEl) => {
      const strategy = this.parseStrategy(strategyEl)
      if (strategy) {
        strategies.push(strategy)
      }
    })

    return strategies
  }

  private parseStrategy(strategyEl: Element): Strategy | null {
    const name = strategyEl.getAttribute("name")
    const uiRep = strategyEl.getAttribute("uiRep")
    const wireValue = strategyEl.getAttribute("wireValue")

    if (!name || !uiRep || !wireValue) {
      console.warn("Strategy missing required attributes")
      return null
    }

    const parameters = this.parseParameters(strategyEl)
    const validationRules = this.parseValidationRules(strategyEl)
    const layout = this.parseLayout(strategyEl)
    const filter = this.parseStrategyFilter(strategyEl)

    return {
      name,
      uiRep,
      wireValue,
      fixMsgType: strategyEl.getAttribute("fixMsgType") || undefined,
      providerID: strategyEl.getAttribute("providerID") || undefined,
      version: strategyEl.getAttribute("version") || undefined,
      providerSubID: strategyEl.getAttribute("providerSubID") || undefined,
      imageLocation: strategyEl.getAttribute("imageLocation") || undefined,
      filter: filter || undefined,
      parameters,
      validationRules,
      layout,
    }
  }

  private parseParameters(strategyEl: Element): Parameter[] {
    const parameters: Parameter[] = []
    const parameterElements = strategyEl.querySelectorAll(":scope > Parameter")

    parameterElements.forEach((paramEl) => {
      const name = paramEl.getAttribute("name")
      const xsi_type = paramEl.getAttribute("xsi:type")
      const use = paramEl.getAttribute("use") as "optional" | "required"

      if (name && xsi_type) {
        const enumPairs = this.parseEnumPairs(paramEl)

        parameters.push({
          name,
          xsi_type: xsi_type.replace(/^[^:]+:/, "").replace(/_t$/, "") as any,
          use: use || "optional",
          fixTag: paramEl.getAttribute("fixTag") ? Number.parseInt(paramEl.getAttribute("fixTag")!) : undefined,
          minValue: paramEl.getAttribute("minValue") || undefined,
          maxValue: paramEl.getAttribute("maxValue") || undefined,
          constValue: paramEl.getAttribute("constValue") || undefined,
          mutableOnCxlRpl: paramEl.getAttribute("mutableOnCxlRpl") === "true",
          revertOnCxlRpl: paramEl.getAttribute("revertOnCxlRpl") === "true",
          definedByFIX: paramEl.getAttribute("definedByFIX") === "true",
          enumPairs: enumPairs.length > 0 ? enumPairs : undefined,
          localMktTz: paramEl.getAttribute("localMktTz") || undefined,
        })
      }
    })

    return parameters
  }

  private parseEnumPairs(paramEl: Element): EnumPair[] {
    const enumPairs: EnumPair[] = []
    const enumPairElements = paramEl.querySelectorAll(":scope > EnumPair")

    enumPairElements.forEach((enumEl) => {
      const enumID = enumEl.getAttribute("enumID")
      const wireValue = enumEl.getAttribute("wireValue")
      const description = enumEl.querySelector("Description")?.textContent || undefined

      if (enumID && wireValue) {
        enumPairs.push({ enumID, wireValue, description })
      }
    })

    return enumPairs
  }

  private parseValidationRules(strategyEl: Element): ValidationRule[] {
    const rules: ValidationRule[] = []
    const strategyEditElements = strategyEl.querySelectorAll(":scope > StrategyEdit")

    strategyEditElements.forEach((strategyEditEl) => {
      const editEl = strategyEditEl.querySelector(":scope > Edit")
      if (editEl) {
        const edit = this.parseEdit(editEl)
        if (edit) {
          rules.push({
            id: strategyEditEl.getAttribute("id") || undefined,
            edit,
            errorMessage: strategyEditEl.getAttribute("errorMessage") || undefined,
          })
        }
      }
    })

    return rules
  }

  private parseEdit(editEl: Element): Edit | null {
    const field = editEl.getAttribute("field")
    const field2 = editEl.getAttribute("field2") // Added field2 support
    const operator = editEl.getAttribute("operator") as Edit["operator"]
    const value = editEl.getAttribute("value") || undefined
    const value2 = editEl.getAttribute("value2") || undefined
    const logicOperator = editEl.getAttribute("logicOperator") as Edit["logicOperator"] | undefined

    if (!operator) {
      return null
    }

    const childEdits: Edit[] = []
    const childEditElements = editEl.querySelectorAll(":scope > Edit")
    childEditElements.forEach((childEl) => {
      const childEdit = this.parseEdit(childEl)
      if (childEdit) {
        childEdits.push(childEdit)
      }
    })

    return {
      id: editEl.getAttribute("id") || undefined,
      field: field || undefined,
      field2: field2 || undefined, // Include field2 in result
      operator,
      value,
      value2,
      logicOperator,
      edits: childEdits.length > 0 ? childEdits : undefined,
    }
  }

  private parseLayout(strategyEl: Element): { panels: StrategyPanel[] } {
    const panels: StrategyPanel[] = []
    const layoutEl = strategyEl.querySelector(":scope > StrategyLayout")

    if (!layoutEl) {
      return { panels: [] }
    }

    const panelElements = layoutEl.querySelectorAll(":scope > StrategyPanel")
    panelElements.forEach((panelEl) => {
      const panel = this.parsePanel(panelEl)
      if (panel) {
        panels.push(panel)
      }
    })

    return { panels }
  }

  private parsePanel(panelEl: Element): StrategyPanel | null {
    const controls = this.parseControls(panelEl)

    const nestedPanels: StrategyPanel[] = []
    const nestedPanelElements = panelEl.querySelectorAll(":scope > StrategyPanel")
    nestedPanelElements.forEach((nestedPanelEl) => {
      const nestedPanel = this.parsePanel(nestedPanelEl)
      if (nestedPanel) {
        nestedPanels.push(nestedPanel)
      }
    })

    return {
      title: panelEl.getAttribute("title") || undefined,
      collapsed: panelEl.getAttribute("collapsed") === "true",
      collapsible: panelEl.getAttribute("collapsible") !== "false", // Default to true if not specified
      color: panelEl.getAttribute("color") || undefined,
      orientation: (panelEl.getAttribute("orientation") as "HORIZONTAL" | "VERTICAL") || "VERTICAL",
      controls,
      panels: nestedPanels.length > 0 ? nestedPanels : undefined,
    }
  }

  private parseControls(panelEl: Element): Control[] {
    const controls: Control[] = []
    const controlElements = panelEl.querySelectorAll(":scope > Control")

    controlElements.forEach((controlEl) => {
      const id = controlEl.getAttribute("ID")
      const xsi_type = controlEl.getAttribute("xsi:type")

      if (id && xsi_type) {
        controls.push({
          id,
          xsi_type: xsi_type.replace(/^[^:]+:/, "").replace(/_t$/, "") as any,
          parameterRef: controlEl.getAttribute("parameterRef") || undefined,
          label: controlEl.getAttribute("label") || undefined,
          initValue: controlEl.getAttribute("initValue") || undefined,
          initValueMode: controlEl.getAttribute("initValueMode") || undefined, // Added initValueMode
          tooltip: controlEl.getAttribute("tooltip") || undefined,
          disableForTemplate: controlEl.getAttribute("disableForTemplate") === "true",
          orientation: (controlEl.getAttribute("orientation") as "HORIZONTAL" | "VERTICAL") || undefined,
          listItems: this.parseListItems(controlEl),
          stateRules: this.parseStateRules(controlEl),
          localMktTz: controlEl.getAttribute("localMktTz") || undefined, // Added localMktTz
          incrementPolicy: controlEl.getAttribute("incrementPolicy") || undefined, // Added incrementPolicy
        })
      }
    })

    return controls
  }

  private parseListItems(controlEl: Element) {
    const items: any[] = []
    const listItemElements = controlEl.querySelectorAll("ListItem")

    listItemElements.forEach((itemEl) => {
      const enumID = itemEl.getAttribute("enumID")
      const uiRep = itemEl.getAttribute("uiRep")

      if (enumID && uiRep) {
        items.push({ enumID, uiRep })
      }
    })

    return items.length > 0 ? items : undefined
  }

  private parseStateRules(controlEl: Element) {
    const rules: any[] = []
    const ruleElements = controlEl.querySelectorAll(":scope > StateRule")

    ruleElements.forEach((ruleEl) => {
      const editEl = ruleEl.querySelector(":scope > Edit")
      if (editEl) {
        const edit = this.parseEdit(editEl)
        if (edit) {
          rules.push({
            id: ruleEl.getAttribute("id") || undefined,
            enabled: ruleEl.hasAttribute("enabled") ? ruleEl.getAttribute("enabled") === "true" : undefined, // Only set if attribute exists
            visible: ruleEl.hasAttribute("visible") ? ruleEl.getAttribute("visible") === "true" : undefined, // Only set if attribute exists
            value: ruleEl.getAttribute("value") || undefined,
            edit,
          })
        }
      }
    })

    return rules.length > 0 ? rules : undefined
  }

  private parseStrategyFilter(strategyEl: Element): any {
    const regions: any[] = []
    const countries: any[] = []
    const markets: any[] = []
    const securityTypes: any[] = []

    // Parse Regions
    const regionElements = strategyEl.querySelectorAll(":scope > Regions > Region")
    regionElements.forEach((regionEl) => {
      const name = regionEl.getAttribute("name")
      const inclusion = regionEl.getAttribute("inclusion") as "Include" | "Exclude"
      if (name) {
        regions.push({ name, inclusion: inclusion || "Include" })
      }
    })

    // Parse Countries
    const countryElements = strategyEl.querySelectorAll(":scope > Countries > Country")
    countryElements.forEach((countryEl) => {
      const countryCode = countryEl.getAttribute("CountryCode")
      const inclusion = countryEl.getAttribute("inclusion") as "Include" | "Exclude"
      if (countryCode) {
        countries.push({ countryCode, inclusion: inclusion || "Include" })
      }
    })

    // Parse Markets
    const marketElements = strategyEl.querySelectorAll(":scope > Markets > Market")
    marketElements.forEach((marketEl) => {
      const mic = marketEl.getAttribute("MICCode")
      const inclusion = marketEl.getAttribute("inclusion") as "Include" | "Exclude"
      if (mic) {
        markets.push({ mic, inclusion: inclusion || "Include" })
      }
    })

    // Parse SecurityTypes
    const securityTypeElements = strategyEl.querySelectorAll(":scope > SecurityTypes > SecurityType")
    securityTypeElements.forEach((secTypeEl) => {
      const name = secTypeEl.getAttribute("name")
      const inclusion = secTypeEl.getAttribute("inclusion") as "Include" | "Exclude"
      if (name) {
        securityTypes.push({ name, inclusion: inclusion || "Include" })
      }
    })

    if (regions.length === 0 && countries.length === 0 && markets.length === 0 && securityTypes.length === 0) {
      return null
    }

    return {
      regions: regions.length > 0 ? regions : undefined,
      countries: countries.length > 0 ? countries : undefined,
      markets: markets.length > 0 ? markets : undefined,
      securityTypes: securityTypes.length > 0 ? securityTypes : undefined,
    }
  }
}
