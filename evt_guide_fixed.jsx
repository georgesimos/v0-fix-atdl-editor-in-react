import { useState, useRef, useEffect } from "react";
import { LineChart, Line, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer, Cell } from "recharts";

const C = ["#6366f1","#0891b2","#d97706","#059669","#ea580c","#7c3aed","#db2777","#0284c7","#65a30d","#e11d48","#0d9488","#9333ea","#f43f5e","#2563eb","#0f766e"];

const MODS = [
  {
    emoji: "📈", title: "Options 101", sub: "What is an option?", color: C[0],
    intro: "An option gives you the RIGHT (not the obligation) to buy or sell a stock at a fixed price before a deadline. You pay a premium for this right. Think of it like a deposit on a house.",
    concepts: [
      { icon: "🟢", title: "Call = Right to BUY", simple: "You think Apple will rise. Pay $5 premium for the right to buy at $100. If Apple hits $115, profit $10. If it falls, lose $5. Limited downside, unlimited upside." },
      { icon: "🔴", title: "Put = Right to SELL", simple: "You think Apple will fall. Pay $5 for right to sell at $100. Apple drops to $85, sell at $100. Profit $10. Puts are insurance." },
      { icon: "💡", title: "ITM / ATM / OTM", simple: "In-The-Money = profitable now. At-The-Money = at strike. Out-of-The-Money = not profitable. ATM most liquid." },
      { icon: "⏳", title: "Time Value", simple: "Premium = intrinsic + extrinsic. Extrinsic decays (theta). Near expiry, extrinsic goes to zero." },
      { icon: "📜", title: "Contract Specs", simple: "US equity options: 100 shares/contract. Standard monthly expiries 3rd Friday. Weeklies every Friday. $2.50 premium means $250/contract." },
      { icon: "📅", title: "Expiry Types", simple: "MONTHLY: 3rd Friday. WEEKLY: every Friday. 0DTE: expires today. QUARTERLY: end of quarter. LEAPS: 1-2 years. FLEX: custom. Each has different Greek profile." },
      { icon: "⏱️", title: "0DTE — Same-Day Expiry", simple: "40%+ of SPX volume now. Pure gamma, no time value. Delta flips 0 to 1 as stock crosses strike. High risk, high reward. Used for short-vol income, event plays." },
      { icon: "🔄", title: "Expiry Roll", simple: "Close front-month, open next. Roll too early = extra premium. Too late = gamma risk. Large positions roll over days. EVT tracks DTE per position." },
      { icon: "📆", title: "AM vs PM Settlement", simple: "SPY/equity: PM-settled at 4pm close. SPX weekly: AM-settled at Friday OPEN. Fed data Friday morning can move SPX 20+ points between Thursday close and Friday open." },
      { icon: "⚠️", title: "Assignment", simple: "Buyer exercises, seller assigned (must deliver). American options: anytime. Dividends trigger early exercise of deep ITM calls." },
    ],
    terms: [{ t: "Strike", d: "Price to buy/sell at" }, { t: "Premium", d: "Cost of option" }, { t: "Expiry", d: "Deadline" }, { t: "Multiplier", d: "100 shares/contract" }, { t: "DTE", d: "Days to expiry" }, { t: "0DTE", d: "Expires today" }, { t: "LEAPS", d: "1-2 year options" }],
    evt: "Every click in EVT -> FIX order. Trade ticket, strike picker, expiry dropdown — all of Module 1. You build this chain.",
    formula: "Long Call = max(S-K, 0) - premium\nLong Put = max(K-S, 0) - premium\nShort Call = premium - max(S-K, 0) [unlimited loss]\n\nExample: AAPL $185 call @ $2.50, stock at $195\nP&L = 10 - 2.50 = $7.50/share * 100 = $750/contract\n\nDTE Conventions:\n0DTE = today, max gamma\n1-7 DTE = weeklies\n30 DTE = front month\n365+ DTE = LEAPS\n\nTheta accelerates ~1/sqrt(DTE) — sharp in final 30 days.",
    code: "Single-Leg Order Example:\nMsgType=D (NewOrderSingle)\nTag 55=AAPL  Symbol\nTag 201=1  PutOrCall (1=Call, 0=Put)\nTag 202=185  Strike\nTag 200=202412  Expiry YYYYMM\nTag 54=1  Side (1=Buy, 2=Sell)\nTag 38=500  OrderQty\nTag 40=2  OrdType (Limit)\nTag 44=2.50  Price",
    pitfalls: [
      { t: "Forgetting 100 multiplier", d: "AAPL call at $2.50 = $250/contract, not $2.50. Multiplier bugs ship to prod. Always have a constant." },
      { t: "Strike vs premium confusion", d: "$185 strike might cost $2.50. Mixing in UI = classic bug." },
      { t: "American vs European", d: "SPX = European. AAPL = American. Assuming European for American shorts = surprise assignments." },
      { t: "AM vs PM settlement", d: "SPX weekly uses Friday OPEN print, not close. Fed data Friday morning = huge gaps. Label clearly in EVT." },
      { t: "0DTE infinite Greeks", d: "As T->0, gamma explodes. Pricing may NaN. Special-case DTE=0 explicitly." },
      { t: "Roll failures", d: "Position marked rolled but order failed. Now holding expiring options overnight. Always confirm roll execution." },
    ],
    quiz: [
      { q: "Call with strike $100, stock $92:", opts: ["ITM", "ATM", "OTM", "Expired"], ans: 2, exp: "Stock below strike = OTM." },
      { q: "Max loss for call buyer:", opts: ["Unlimited", "Strike x 100", "Premium", "Zero"], ans: 2, exp: "Capped at premium paid." },
      { q: "Who has obligation?", opts: ["Buyer", "Seller", "Both", "Exchange"], ans: 1, exp: "Seller must fulfill if exercised." },
      { q: "1 AAPL contract =", opts: ["1 share", "10", "100", "1000"], ans: 2, exp: "US equity multiplier = 100." },
      { q: "AAPL $185 call at $3.50, 10 contracts cost:", opts: ["$35", "$350", "$3,500", "$35,000"], ans: 2, exp: "3.50 x 100 x 10 = $3,500." },
      { q: "SPX weekly options settle:", opts: ["PM", "AM (Friday open)", "Noon", "Intraday"], ans: 1, exp: "AM-settled — uses Friday opening print." },
      { q: "0DTE means:", opts: ["Delta zero", "Expires today", "OTM", "Zero vol"], ans: 1, exp: "Zero days to expiry — pure gamma." },
      { q: "LEAPS are options with:", opts: ["Daily expiry", "Weekly expiry", "1-2 year expiry", "No expiry"], ans: 2, exp: "Long-term, high vega, low gamma." },
    ],
    scenarios: [
      { tag: "Trade", title: "AAPL Earnings Call Buy", story: "Earnings tomorrow. Buy 500 AAPL $185 calls, stock $182, Friday expiry, $2.50 premium. Cost $125K. Breakeven $187.50.", dev: "Single-leg NewOrderSingle. Validate, build FIX, route. Blotter shows Working." },
      { tag: "Hedge", title: "PM Portfolio Protection", story: "PM owns $50M SPY. Buys OTM puts for $200K. SPY drops 8%, puts pay ~$1.8M. Insurance.", dev: "Institutional size. May split across CBOE, ISE, ARCA to avoid impact." },
      { tag: "0DTE", title: "Friday 3:45 PM Disaster", story: "SPX at 5000. Sold 500 0DTE $5000 calls for $0.40 ($20K). At 3:50, SPX rallies to 5005. Calls now $5. Loss: $250K in 5 minutes.", dev: "0DTE needs expiry-day warnings, minute-level Greeks, mandatory pre-3pm confirmation for shorts." },
      { tag: "Roll", title: "Monthly Roll Over 4 Days", story: "Monday before 3rd Friday. Desk holds 2000 SPX calls expiring Friday. Rolls 500/day for 4 days. Avoids market impact.", dev: "EVT tracks roll schedule per position. Automated via TWXO. Alerts if daily targets missed." },
      { tag: "LEAPS", title: "2-Year Vega Position", story: "Buys AAPL 2-year $150 LEAPS calls. Stock at $180. Massive vega, tiny gamma. View: AAPL vol cheap long-term.", dev: "LEAPS: DTE > 365. Pricing must handle long tenor, rates, dividends." },
      { tag: "Settlement", title: "The AM-Settlement Trap", story: "Short SPX 5000 calls, AM-settled, expire Friday. Thursday close SPX 4998. Friday 8:30am Fed data, SPX gaps to 5015 on open. Loss: $150K on 1000 contracts.", dev: "Label AM vs PM settlement clearly. Alert on short AM-settled positions held into catalyst Fridays." },
    ]
  },

  {
    emoji: "🌊", title: "Volatility", sub: "Why vol is the real trade", color: C[1],
    intro: "In options, you bet on HOW MUCH a stock moves, not just direction. Volatility measures this. Implied vol is almost always higher than realized. That gap is where the money is.",
    concepts: [
      { icon: "📊", title: "Realized vs Implied", simple: "RV = what happened. IV = market expectation from option prices. IV > RV persistently. The gap (VRP) is what vol sellers exploit." },
      { icon: "🗺️", title: "Vol Surface", simple: "Plot IV across strikes and expiries. Never flat. OTM puts cost more (skew). Further expiries cost more (term structure)." },
      { icon: "↗️", title: "Skew", simple: "OTM puts have higher IV than OTM calls. Institutions buy downside protection. Measures crash fear." },
      { icon: "📐", title: "Term Structure", simple: "ATM IV across expiries. Usually upward-sloping. Inverts in stress — near-term > long-dated." },
      { icon: "🎲", title: "Vol of Vol", simple: "Vol itself moves. VVIX measures it. Matters for exotics. Markets have heavy tails." },
      { icon: "💥", title: "Vol Regimes", simple: "Low (VIX<15), elevated (15-25), stress (>25). Regime shifts sudden. Size positions for current regime." },
      { icon: "🔗", title: "Vol Products", simple: "VIX futures/options. Variance swaps (pure sigma^2). Volatility ETFs (VXX). Lets desks trade vol directly." },
    ],
    terms: [{ t: "IV", d: "Implied Vol" }, { t: "RV", d: "Realized Vol" }, { t: "VRP", d: "IV minus RV" }, { t: "Skew", d: "Put vs call IV" }, { t: "VIX", d: "30-day SPX IV" }, { t: "VVIX", d: "Vol of VIX" }],
    evt: "AquaVol targets vol levels. Dispersion lives in the vol surface. Your code maintains the surface display, flags spikes.",
    formula: "Realized Vol (annualized): sigma = sqrt(252) * stdev(log returns)\n\nVol Risk Premium: VRP = IV - E[RV]\n\nExample: daily stdev = 1.5%\nRV = 1.5% * sqrt(252) = 23.8% annualized\n\nBlack-Scholes IV inverted via Newton-Raphson on:\nC = S*N(d1) - K*exp(-rT)*N(d2)",
    code: "Key vol metrics in EVT:\n- 30-day RV: rolling stdev of returns\n- Front-month ATM IV: extracted from nearest expiry\n- IV Rank: where current IV sits in 52-week range\n- IV Percentile: % of days IV was lower\n- Skew: 25-delta RR value\n- Term structure slope: M3 IV - M1 IV",
    pitfalls: [
      { t: "Day-count convention", d: "252 vs 365. Inconsistent = phantom P&L between pricing and risk." },
      { t: "Non-log returns", d: "Vol assumes log returns. Simple returns introduce bias." },
      { t: "Weekend theta", d: "3 days theta charged, 2 trading days. Rookie error." },
      { t: "Surface arbitrage", d: "Splines produce arb. Use SVI/SABR for arb-free fits." },
      { t: "IV quote conventions", d: "%, bps, points. Always confirm units." },
    ],
    quiz: [
      { q: "IV comes from:", opts: ["Historical", "Option prices", "Earnings", "Fed"], ans: 1, exp: "Extracted from current option prices." },
      { q: "VRP means IV is usually:", opts: ["Lower", "Equal", "Higher than RV", "Random"], ans: 2, exp: "IV > RV persistently — risk premium." },
      { q: "OTM puts have ___ IV than OTM calls:", opts: ["Lower", "Same", "Higher", "Zero"], ans: 2, exp: "Negative skew — institutions buy puts." },
      { q: "Daily stdev 2%. Annualized:", opts: ["2%", "25%", "32%", "50%"], ans: 2, exp: "2% * sqrt(252) ~ 32%." },
      { q: "Inverted term structure:", opts: ["Long > short", "Short > long", "Equal", "Flat"], ans: 1, exp: "Near-term panic above long-dated." },
      { q: "VVIX measures:", opts: ["Stock vol", "Vol of VIX", "Bond vol", "Corr"], ans: 1, exp: "Vol of vol." },
      { q: "Variance swap pays:", opts: ["Fixed", "S at expiry", "RV^2 - K_var", "IV"], ans: 2, exp: "Realized variance minus strike." },
    ],
    scenarios: [
      { tag: "Spike", title: "VIX 16->35 Overnight", story: "Fed hawkish. VIX doubles. Desk short vega. P&L -$2M. Vega limit breached.", dev: "Greek display red. Risk alerts. High-volume reactive trading. System stability matters." },
      { tag: "Trade", title: "Selling Overpriced Vol", story: "SPX IV 22%, RV 14%. Desk sells straddles, collects $3M. SPX quiet for a month. Desk keeps premium.", dev: "Multi-leg order. Your code links legs, aggregates vega." },
      { tag: "Term", title: "Earnings Calendar Spread", story: "TSLA earnings next week. Front IV 120%, back 60%. Sell front, buy back. Post-earnings front crushes to 40%. +$1.5M.", dev: "Multi-leg across expiries. Handle front expiring while back continues." },
      { tag: "Arb", title: "Butterfly Arb Detection", story: "EVT monitor flags butterfly at -$0.05. Trader hits it. +$50K before MM corrects.", dev: "Surface calibration checks: butterflies non-negative, calendars non-negative." },
      { tag: "Regime", title: "March 2020 Vol Break", story: "COVID. VIX 14->82 in 3 weeks. Vol sellers blow up. Dispersion crushed as correlation->1.", dev: "Risk limits triggered continuously. System stress test. Those that didn't fail won market share." },
    ]
  },

  {
    emoji: "🔢", title: "The Greeks", sub: "Your risk dashboard", color: C[2],
    intro: "Greeks measure sensitivity. Delta=speedometer, gamma=acceleration, vega=weather, theta=fuel gauge. Master Greeks, master vol trading.",
    concepts: [
      { icon: "⚡", title: "Delta", simple: "Option gains delta per $1 stock move. Call: 0 to 1. Put: -1 to 0. ATM ~ 0.50. Most-watched number in EVT." },
      { icon: "🎢", title: "Gamma", simple: "How fast delta changes. High near ATM and expiry. Long gamma loves moves. Gamma scalping: delta-hedge, buy low sell high." },
      { icon: "🌡️", title: "Vega", simple: "Sensitivity to IV. Long options = long vega. IV +1% = vega P&L. Highest ATM long-dated. Primary vol desk risk." },
      { icon: "⏰", title: "Theta", simple: "Daily erosion. Long options: negative theta. Worst ATM near expiry. Weekends: 3 days charged." },
      { icon: "🌀", title: "Rho", simple: "Sensitivity to rates. Ignored until 2022. Long-dated matters. LEAPS traders manage it." },
      { icon: "🌊", title: "Higher-Order Greeks", simple: "Vanna=skew risk. Volga=vol convexity. Charm=delta bleed. Matter for large books and exotics." },
      { icon: "📋", title: "Position Greeks", simple: "Desk Greeks = sum across positions. Real-time aggregation with sub-100ms refresh = engineering challenge." },
    ],
    terms: [{ t: "Delta", d: "Per $1 move" }, { t: "Gamma", d: "Delta change rate" }, { t: "Vega", d: "Per 1% IV" }, { t: "Theta", d: "Daily decay" }, { t: "Vanna", d: "Delta vs vol" }, { t: "Volga", d: "Vega vs vol" }],
    evt: "EVT's risk ladder aggregates all Greeks real-time. Wrong aggregation = wrong hedge = P&L hit. Most business-critical UI.",
    formula: "BS Call Greeks:\nDelta = N(d1)\nGamma = phi(d1) / (S*sigma*sqrt(T))\nVega = S*phi(d1)*sqrt(T) / 100\nTheta = [terms] / 365\n\nWhere d1 = [ln(S/K) + (r+sigma^2/2)T] / (sigma*sqrt(T))\n\nExample S=100, K=100, T=0.25, sigma=20%:\nDelta~0.57, Gamma~0.04, Vega~0.20",
    code: "Greeks aggregation pattern:\nfor each position in book:\n  calc Greeks from vol surface\n  multiply by position size\n  add to book totals\n\nPerformance: incremental updates only,\nnot full recalc. Use dirty flags on\nposition changes and vol updates.\nTarget: <100ms from tick to display.",
    pitfalls: [
      { t: "Greek signs for shorts", d: "Long call: +D+G+V-T. Short: flip all signs. Position manager must handle." },
      { t: "Vega conventions", d: "Per 1% IV vs per 1 vol point. 100x error if mixed." },
      { t: "Theta: annual vs daily", d: "BSM gives annual. Traders want daily. Divide by 365." },
      { t: "Gamma explosion near expiry", d: "T->0 makes gamma infinite. Special-case expiry day." },
      { t: "Discrete vs continuous hedging", d: "BSM assumes continuous. Real = discrete. Error accumulates." },
    ],
    quiz: [
      { q: "0.50 delta call, stock +$2:", opts: ["$0.50", "$1.00", "$2.00", "$0.25"], ans: 1, exp: "0.50 * $2 = $1.00." },
      { q: "Long options are ___ theta:", opts: ["Positive", "Negative", "Zero", "Variable"], ans: 1, exp: "Buyers pay decay." },
      { q: "Vega highest for:", opts: ["Deep ITM short", "ATM long", "Deep OTM short", "Any ITM"], ans: 1, exp: "ATM + long-dated." },
      { q: "Gamma highest for:", opts: ["Deep ITM long", "Deep OTM long", "ATM near expiry", "Any OTM"], ans: 2, exp: "Peaks ATM, spikes near expiry." },
      { q: "VIX +5. Vega $100K. Gain:", opts: ["$500K", "$100K", "$50K", "$5K"], ans: 0, exp: "$100K * 5 = $500K." },
      { q: "Vanna measures:", opts: ["Theta", "Delta vs vol", "Gamma vs time", "Rho vs spot"], ans: 1, exp: "dDelta/dSigma. Key skew risk." },
      { q: "Long gamma, big move:", opts: ["Negative", "Positive", "Zero", "Depends"], ans: 1, exp: "Profits direction-agnostic." },
    ],
    scenarios: [
      { tag: "Morning", title: "9:45 AM Delta Hedge", story: "Market +1.2% in 15 min. Delta drifted +$40K->+$175K (gamma). 'Get flat.' Sells $135K SPY.", dev: "You build Greek aggregator. Sub-100ms refresh." },
      { tag: "Expiry", title: "Friday Gamma Explosion", story: "SPX expires 4pm. Massive OI near strikes. Every 5-point move = $500K delta shift.", dev: "Blotter handles 50+ orders/min bursts. Highest reliability test." },
      { tag: "Vega", title: "FOMC Crushes Vol", story: "Fed dovish. VIX 16->13. Long vega $400K = -$1.2M. Gamma into rally = +$600K.", dev: "Display vega AND gamma P&L separately." },
      { tag: "Vanna", title: "Skew Trade", story: "Risk reversal: +200 SPY 25D calls, -200 puts. Zero vega, pure vanna. Skew widens, +$400K.", dev: "EVT must display vanna. Few systems do. Build it." },
      { tag: "Debug", title: "Missing Vega Incident", story: "Desk reports $300K. Risk system $450K. Investigation: missing dispersion short legs. 2 weeks invisible.", dev: "Position scope bugs common. Daily recon: EVT vs downstream." },
    ]
  },

  {
    emoji: "🎯", title: "Strategies", sub: "From clicks to dispersion", color: C[3],
    intro: "Options strategies combine legs to express views — direction, vol, time, correlation. Single-leg simple. Dispersion 50+ legs. EVT handles all.",
    concepts: [
      { icon: "🎲", title: "Single-Leg", simple: "Buy/sell one option. Long call (+D+G+V). Long put (-D+G+V). Short gives theta. Four building blocks." },
      { icon: "📐", title: "Vertical Spreads", simple: "Bull call spread: buy $100 call, sell $110. Caps cost, caps profit. Credit spreads collect premium." },
      { icon: "🦋", title: "Butterflies", simple: "1-2-1 strike combo. Iron Condor: short put spread + short call spread. Range-bound." },
      { icon: "📏", title: "Straddles", simple: "Long ATM call + put. Bet on big move. Strangle: OTM versions, cheaper. Short = systematic vol sellers' workhorse." },
      { icon: "📅", title: "Calendars", simple: "Same strike, different expiries. Profit from decay differential. Diagonal: different strikes AND expiries." },
      { icon: "🌐", title: "Dispersion", simple: "Sell SPX options, buy components. Profit when stocks decorrelate. 20-50 legs. Core EVT strategy." },
      { icon: "↔️", title: "Risk Reversals", simple: "Long OTM call + short OTM put. Zero delta, zero vega at inception. Pure vanna. Trades skew." },
    ],
    terms: [{ t: "Vertical", d: "Different strikes, same expiry" }, { t: "Straddle", d: "Call+put same strike" }, { t: "Butterfly", d: "1-2-1 combo" }, { t: "Calendar", d: "Different expiries" }, { t: "Dispersion", d: "Sell index, buy components" }],
    evt: "Multi-leg module links legs into strategy tickets. Dispersion 20-50 legs. Your code handles linking, partial fills, routing.",
    formula: "Bull Call Spread (K1<K2):\nP&L = max(S-K1,0) - max(S-K2,0) - debit\nMax = K2 - K1 - debit\n\nLong Straddle:\nP&L = |S-K| - total_premium\nBreakeven: K +/- premium\n\nDispersion (approx):\nindex_var = rho_bar * (sum(w*sigma))^2",
    code: "Multi-leg FIX NewOrderMultileg:\nMsgType=AB\n555=NoLegs (N)\nLeg format: 600=Symbol, 608=OC/OP,\n  612=Strike, 610=Expiry, 624=Side\n40=2 (Limit), 44=NetPrice\n\nLeg-ratio: integer ratios in tag 623\ne.g., Ratio backspread: 1:2 (buy 1 ITM,\nsell 2 OTM)",
    pitfalls: [
      { t: "Legs filling separately", d: "Straddle call fills, put doesn't. Now naked call. Handle 'legged out'." },
      { t: "Dispersion ratio mismatches", d: "One leg partials, others fill. Off-ratio basket. Rebalance or hold?" },
      { t: "Calendar expiry mismatch", d: "Short leg expires, long continues. Position becomes single-leg." },
      { t: "Spread cost killing edge", d: "4-leg condor pays spread each leg. Execution quality matters." },
    ],
    quiz: [
      { q: "Straddle profits when:", opts: ["Up", "Down", "Big move either way", "Flat"], ans: 2, exp: "Long gamma + vega." },
      { q: "Dispersion profits when:", opts: ["Rally together", "Independent", "With index", "Flat"], ans: 1, exp: "Short correlation." },
      { q: "Iron Condor profits when:", opts: ["Big move", "In range", "Spike", "Crash"], ans: 1, exp: "Short vol, range-bound." },
      { q: "Bull spread vs long call:", opts: ["Higher P&L, cost", "Lower P&L, cost", "Same P&L, lower cost", "Higher, lower"], ans: 1, exp: "Caps profit, cheaper." },
      { q: "Risk reversal has:", opts: ["Large vega", "Zero vega, positive vanna", "Positive delta", "Negative gamma"], ans: 1, exp: "Pure vanna, skew trade." },
      { q: "Butterfly max profit at:", opts: ["Rally", "Crash", "Middle strike", "High vol"], ans: 2, exp: "S=middle strike at expiry." },
      { q: "Calendar spread:", opts: ["Different strikes", "Same strike, different expiries", "Calls+puts", "Multi-underlying"], ans: 1, exp: "Term structure trade." },
    ],
    scenarios: [
      { tag: "Earnings", title: "TSLA Straddle", story: "TSLA $250. 200 straddles at $15. Cost $1.5M. TSLA drops $22 on miss. +$700K.", dev: "Multi-leg. If call fills, put doesn't: cancel or complete? State machine." },
      { tag: "Dispersion", title: "Monthly SPX Reset", story: "Sell $10M SPX vega, buy proportional in top 20. SPX moves 2%, stocks 6-8%. Low corr -> profits.", dev: "21-leg basket. Track per-leg fills. Partial-fill handling core design." },
      { tag: "Condor", title: "Weekly Iron Condors", story: "Fund sells SPX condors weekly. 45/52 profitable. Losses are BIG — March 2020 wiped a year.", dev: "P&L with tail risk reserve. Risk managers scrutinize." },
      { tag: "Skew", title: "RR Into Selloff", story: "Rally compressed skew. Trader enters 25D RR. Market sells off, skew widens. +$2M from skew.", dev: "Scenario analysis: 'if skew +3 points?' Display vanna." },
      { tag: "Legging", title: "When Legs Break", story: "TWXO 4-leg condor. Market drops mid-execution. 3 legs filled, 1 couldn't. Broken position.", dev: "Auto-cancel? Market orders? Alert? Your state machine." },
    ]
  },

  {
    emoji: "⚡", title: "Algo Execution", sub: "TWXO, AquaVol, FIX ADTL", color: C[4],
    intro: "One massive order moves the market against you. Algos slice orders into smart pieces. EVT uses TWXO (time-based) and AquaVol (vol-adaptive).",
    concepts: [
      { icon: "🥷", title: "Market Impact", simple: "Buy 10K NVDA in one order — HFTs front-run, prices rise. Square-root law: impact ~ sqrt(Q/ADV) * sigma." },
      { icon: "⏱️", title: "TWXO", simple: "TWAP-based. Slices evenly over duration. Every 12 min: 500 contracts. FIX ADTL tags configure." },
      { icon: "🌊", title: "AquaVol", simple: "Vol-adaptive. High vol -> slow down. Low vol -> trade more. Beats static TWAP 10-30 bps in high-vol." },
      { icon: "📊", title: "Implementation Shortfall", simple: "IS = (avg_fill - arrival) * qty. THE benchmark. Top algos <5 bps on large orders." },
      { icon: "🎯", title: "VWAP vs TWAP", simple: "TWAP: over time. VWAP: proportional to volume. Different benchmarks, different goals." },
      { icon: "🔀", title: "Smart Order Routing", simple: "Same option on 10+ exchanges. SOR picks best: price, liquidity, fees. Dark pools first." },
      { icon: "⚠️", title: "Adverse Selection", simple: "Fills from informed traders. Post-fill price moves against you = toxic. Measure markouts by venue." },
    ],
    terms: [{ t: "Market Impact", d: "Price moves from your order" }, { t: "TWAP", d: "Time-weighted" }, { t: "VWAP", d: "Volume-weighted" }, { t: "IS", d: "Implementation Shortfall" }, { t: "ADTL", d: "Custom FIX algo tags" }],
    evt: "TWXO and AquaVol are core EVT. You build ADTL tag construction, fill analytics, order progress. Bad fills? Read FIX logs.",
    formula: "Implementation Shortfall:\nIS = (avg_fill - arrival) * qty\n   + (close - arrival) * unfilled\n\nSquare-Root Impact:\nDelta_price ~ 0.1 * sigma * sqrt(Q/ADV)\n\nAlmgren-Chriss optimal trajectory:\nx*(t) = sinh(kappa(T-t))/sinh(kappa*T) * N\nkappa = sqrt(lambda*sigma^2/eta)",
    code: "TWXO ADTL Tags:\n9200=TWXO\n9201=Duration (minutes)\n9202=Urgency (1/2/3)\n9203=Slice Size\n9204=Max Participation\n9205=Allowed Venues (CSV)\n\nAquaVol ADTL Tags:\n9200=AQUAVOL\n9210=Vol Threshold (0.25)\n9211=ADAPTIVE\n9212=Target Participation",
    pitfalls: [
      { t: "Urgency misset", d: "Too aggressive: impact. Too passive: unfilled. Show expected IS per setting." },
      { t: "Stale exchange ranking", d: "Routing table cached 60 sec. Thin exchange -> bad fills." },
      { t: "Legged-out multi-leg", d: "TWXO multi-leg: one fills, other rejected. Retry or abort?" },
      { t: "Backtest vs live slippage", d: "Backtests assume mid-fills. Reality hits spread." },
      { t: "ADTL tag typos", d: "Custom tags unvalidated by FIX dict. Validate at send." },
    ],
    quiz: [
      { q: "Market impact:", opts: ["Faster fills", "Price moves against you", "Less risk", "Better VWAP"], ans: 1, exp: "Large orders signal demand." },
      { q: "TWXO via:", opts: ["API", "UI dropdown", "FIX ADTL tags", "Email"], ans: 2, exp: "ADTL tags in FIX message." },
      { q: "AquaVol adjusts on:", opts: ["Time", "P&L", "Current vol", "Size"], ans: 2, exp: "Vol-adaptive." },
      { q: "IS is:", opts: ["Missed orders", "Avg_fill - arrival", "VWAP - TWAP", "Size * spread"], ans: 1, exp: "Standard benchmark." },
      { q: "Square-root impact:", opts: ["~Q", "~sqrt(Q)", "~Q^2", "~1/Q"], ans: 1, exp: "Not linear." },
      { q: "Markouts measure:", opts: ["Speed", "Adverse selection", "Size", "Fees"], ans: 1, exp: "Negative markouts = toxic flow." },
      { q: "VWAP better when:", opts: ["Flat volume", "Concentrated open/close", "High vol", "Illiquid"], ans: 1, exp: "VWAP weights to volume." },
    ],
    scenarios: [
      { tag: "Large", title: "TWXO 5K NVDA", story: "Buy 5K NVDA via TWXO 2hr. Every 12min: 500 contracts. Fills within 0.3% of arrival.", dev: "ADTL: 9200=TWXO, 9201=120, 9203=500. Wrong tag = wrong execution." },
      { tag: "Spike", title: "AquaVol Slows", story: "Selling 1K SPX straddles. VIX 16->24 mid-execution. AquaVol reduces participation. Resumes later.", dev: "Monitoring panel: participation, vol, reasoning. Turns calls into self-service." },
      { tag: "Debug", title: "Bad Fills", story: "Complaint: TWXO fills terrible. Pull FIX by ClOrdID. TWXO routed to ARCA, best price on CBOE.", dev: "FIX log parsing core skill. Build fill analysis tool." },
      { tag: "Toxic", title: "Venue X", story: "Markouts show Venue X at -$0.08 vs Venue Y +$0.02. 60 days. X is toxic. SOR deprioritized.", dev: "Markout computation. Surface venue rankings." },
      { tag: "Legged", title: "Dispersion Out", story: "AquaVol working 21-leg dispersion. SPX sells off. Index filled, components partial. Legged out.", dev: "State machine: detect ratio breach -> pause -> alert -> reconciliation." },
    ]
  },

  {
    emoji: "🔌", title: "FIX Protocol", sub: "Click to fill", color: C[5],
    intro: "Press Send in EVT. Within ms, click becomes FIX message, travels systems, hits exchange, returns fill. FIX is EVT's backbone.",
    concepts: [
      { icon: "📡", title: "FIX Basics", simple: "Universal trading protocol since 1992. Text: tag=value pairs. 55=AAPL, 54=1 (Buy), 38=500, 44=2.50." },
      { icon: "🚦", title: "Order Lifecycle", simple: "NewOrderSingle (D) -> ExecReport ack (0) -> partial (1) -> filled (2) or cancelled (4) or rejected (8)." },
      { icon: "🔑", title: "Key Tags", simple: "11=ClOrdID, 37=OrderID, 39=OrdStatus, 54=Side, 55=Symbol, 38=Qty, 44=Price, 14=CumQty, 6=AvgPrice." },
      { icon: "🗺️", title: "Exchange Ecosystem", simple: "US options: 16 exchanges. Same option on all. Prices differ by pennies. SOR picks best." },
      { icon: "⚡", title: "Binary Encodings", simple: "Text FIX ~3us. SBE: 200ns binary. 15x faster. CME uses SBE. ITCH (Nasdaq) proprietary." },
      { icon: "📋", title: "Drop Copies", simple: "Parallel FIX session for all orders. Middle office, risk, compliance. Async from live flow." },
      { icon: "🛡️", title: "Pre-Trade Risk", simple: "Before FIX leaves: limits, kill switch, fat-finger. SEC Rule 15c3-5 mandates. <1ms latency." },
    ],
    terms: [{ t: "FIX", d: "Universal protocol" }, { t: "MsgType D", d: "New Order" }, { t: "MsgType 8", d: "Execution Report" }, { t: "ClOrdID", d: "Your order ID" }, { t: "OrdStatus", d: "Tag 39 state" }],
    evt: "FIX is EVT's backbone. Every blotter row = FIX order + ExecReports. Reading FIX logs is daily toolkit.",
    formula: "Valid OrdStatus Transitions:\n0 (New) -> 1 (Partial) -> 2 (Filled)\n0 -> 4 (Cancelled)\n0 -> 8 (Rejected)\n1 -> 2 or 4\n\nTerminal states: 2, 4, 8\n\nState machine rejects invalid transitions.",
    code: "Example NewOrderSingle:\n35=D  MsgType (NewOrderSingle)\n49=EVT  SenderCompID\n56=CBOE  TargetCompID\n11=ORD-12345  ClOrdID (your unique)\n55=NVDA  Symbol\n54=1  Side (Buy)\n38=1000  OrderQty\n40=2  OrdType (Limit)\n44=2.50  Price\n59=0  TIF (Day)\n60=20241215-13:45:22.123  Timestamp",
    pitfalls: [
      { t: "Sequence number gaps", d: "Monotonic required. Gap -> ResendRequest. Debug painful." },
      { t: "Clock sync", d: "Tag 60 needs us accuracy. Use PTP in prod." },
      { t: "ClOrdID reuse", d: "Must be unique. Reuse = rejection." },
      { t: "Drop copy lag", d: "Async. Booking may lag seconds." },
      { t: "FIX dialect differences", d: "Every exchange has custom tags. Per-venue mapping." },
    ],
    quiz: [
      { q: "Tag 39=2:", opts: ["Cancelled", "New", "Filled", "Partial"], ans: 2, exp: "Fully Filled." },
      { q: "IOC 1K, 600 available:", opts: ["All or nothing", "600 fill 400 cancel", "Wait", "Reject"], ans: 1, exp: "Immediate or Cancel." },
      { q: "SOR solves:", opts: ["Size", "Different prices across venues", "FIX format", "Risk"], ans: 1, exp: "Route to best." },
      { q: "MsgType D is:", opts: ["Cancel", "Reject", "New Order", "ExecReport"], ans: 2, exp: "NewOrderSingle." },
      { q: "SBE is ___ faster:", opts: ["2x", "5x", "15x", "100x"], ans: 2, exp: "200ns vs 3us." },
      { q: "Drop Copy for:", opts: ["Backup", "Middle office/risk/compliance", "Speed", "Exchange"], ans: 1, exp: "Async monitoring." },
      { q: "Pre-trade risk mandated by:", opts: ["Exchange", "Firm", "SEC 15c3-5", "Optional"], ans: 2, exp: "Market Access Rule." },
    ],
    scenarios: [
      { tag: "Debug", title: "Lost Order", story: "'Order disappeared.' Search by ClOrdID. Find D sent, ExecReport 39=8 Rejected, 'Outside price range.' Solved in 2 min.", dev: "Build FIX log viewer. Most-used debug tool." },
      { tag: "Flash", title: "Dislocation", story: "Market dislocates 90 sec. Orders fill at crazy prices. FIX logs = only source of truth with ns timestamps.", dev: "Design for post-mortems: compressed, searchable." },
      { tag: "Feature", title: "New ADTL Tag", story: "Tag 9210 'max_spread' — pause TWXO. 6 system changes.", dev: "FIX dict, builder, parser, UI, log viewer, UAT. 2-sprint feature." },
      { tag: "Session", title: "Disconnect at Open", story: "9:30 AM. NYSE drops 45 sec. 3 orders in flight. Retransmission — must not double-book.", dev: "Idempotent: ClOrdID dedup." },
      { tag: "Audit", title: "3am Compliance Query", story: "'Every fat-finger rejection Feb 14.' 7 years of logs. Must be searchable.", dev: "Hot/warm/cold tiers. 7-year retention. Critical infra." },
    ]
  },

  {
    emoji: "🏦", title: "The Business", sub: "P&L, limits, desk structure", color: C[6],
    intro: "Trading desk is a business. Makes money trading, manages risk, depends on accurate tech. Every EVT feature serves a function.",
    concepts: [
      { icon: "💰", title: "P&L Attribution", simple: "Made $180K. Delta +$220K, Vega -$80K, Theta +$40K. Reviewed daily. 'Direction worked, vol hurt — reduce vega.'" },
      { icon: "🚧", title: "Risk Limits", simple: "Hard ceilings: vega $500K, delta $2M. Set by Risk Mgmt. Breach = BLOCKED. EVT Greeks feed risk system." },
      { icon: "👥", title: "Desk Structure", simple: "Head Trader owns P&L. Traders execute. Quants build models. Tech = YOU. Middle Office controls. Compliance monitors." },
      { icon: "💸", title: "Revenue Models", simple: "Market making (capture spread), prop trading (take views), client facilitation, structured products. Vol desks combine." },
      { icon: "🛡️", title: "Capital", simple: "Trading uses firm capital. FRTB determines charges. Higher vega = more capital. Costs ~10%/yr. ROE matters." },
      { icon: "📋", title: "Regulatory", simple: "Volcker limits prop. MiFID II: T+1 reporting. Every feature has compliance angle." },
      { icon: "📊", title: "Performance Metrics", simple: "Sharpe (risk-adjusted return), Information Ratio, Max Drawdown, VaR. Bonus evaluation." },
    ],
    terms: [{ t: "MTM", d: "Mark to Market" }, { t: "P&L Explain", d: "Greek breakdown" }, { t: "Vega Limit", d: "Max vol exposure" }, { t: "Middle Office", d: "Independent controls" }, { t: "FRTB", d: "Basel III market risk" }],
    evt: "EVT feeds ALL downstream: risk, P&L, booking, compliance. Bug = cascading failures. Be great tech.",
    formula: "P&L Decomposition:\ndV = Delta*dS + 0.5*Gamma*(dS)^2 + Vega*dSigma + Theta*dt + ...\n\nSharpe: (E[R] - R_f) / sigma * sqrt(252)\n\n99% 1-Day VaR: 2.33 * sigma_portfolio\n\nGamma P&L: 0.5 * Gamma * (dS)^2",
    code: "P&L Attribution calculation:\n1. Get book Greeks at t-1\n2. Get market changes: dS, dSigma, dt\n3. Compute: delta_pnl = Delta * dS\n4. gamma_pnl = 0.5 * Gamma * dS^2\n5. vega_pnl = Vega * dSigma * 100\n6. theta_pnl = Theta\n7. explained = sum above\n8. actual = MTM(t) - MTM(t-1)\n9. unexplained = actual - explained\n\nHealthy book: unexplained < 5%",
    pitfalls: [
      { t: "Valuation timing", d: "NY close vs London. Standardize." },
      { t: "Growing unexplained", d: "Healthy <5%. >10% = model issue." },
      { t: "Reporting deadlines", d: "MiFID T+1, CAT same-day. Missed = fines." },
      { t: "Limit false positives", d: "Stale data flags breach. Alert fatigue." },
      { t: "Corporate actions", d: "Splits, divs adjust options. OCC adjusts, EVT must sync." },
    ],
    quiz: [
      { q: "Vega limit $500K, current $480K, +$50K trade:", opts: ["Executes", "Blocked", "Auto-increase", "Other desk"], ans: 1, exp: "Blocked." },
      { q: "Theta -$20K, no moves:", opts: ["Made $20K", "Lost from time", "Stock moved", "Vega"], ans: 1, exp: "Long options = negative theta." },
      { q: "Middle Office:", opts: ["Executes", "Models", "P&L control", "Algos"], ans: 2, exp: "Independent verification." },
      { q: "Sharpe 2.0:", opts: ["Poor", "2x market", "Return/risk=2", "Lost"], ans: 2, exp: "Good. Elite: 3-4." },
      { q: "Market making revenue:", opts: ["Directional", "Bid-ask spread", "Fees", "Regulation"], ans: 1, exp: "Profit from spread." },
      { q: "FRTB capital:", opts: ["99% VaR", "ES 97.5%", "Stress", "Sharpe"], ans: 1, exp: "Expected Shortfall." },
      { q: "Volcker:", opts: ["All trading", "Bank prop", "HFT", "Retail"], ans: 1, exp: "Banks limited on prop." },
    ],
    scenarios: [
      { tag: "Morning", title: "P&L Explain 7:30 AM", story: "Head trader: '$340K yesterday. Walk through.' Delta +$280K, Gamma +$60K, Vega -$30K, Theta +$30K.", dev: "EVT -> Murex nightly. Missing trade = broken attribution." },
      { tag: "Breach", title: "Vega Limit", story: "Vega $498K. Next straddle blocked. Risk declines exception. Desk unwinds $30K at $15K cost.", dev: "Greeks pushed every 100ms. Pre-trade check synchronous." },
      { tag: "Capital", title: "Year-End", story: "Desk: $200M capital, $35M P&L = 17.5% ROE. Gets more capital next year.", dev: "Capital attribution monthly. Feeds bonus." },
      { tag: "Incident", title: "Missing $2M Position", story: "Risk $350K, Murex $380K. One trade never booked. 2 weeks wrong risk.", dev: "EOD recon: EVT vs Murex. Alerts on breaks. Daily not weekly." },
      { tag: "Launch", title: "New Asia Desk", story: "Extend EVT: 24h trading, Tokyo/HK, JPY/HKD. 6-month project.", dev: "Global timestamps, multi-currency, regional routing. Platform not US-only." },
    ]
  },

  {
    emoji: "🏪", title: "Market Making", sub: "Liquidity & spread capture", color: C[7],
    intro: "MMs quote both bid and ask, capturing the spread. Simple concept, high-speed science. Every quote is a decision about fair value, adverse selection, inventory.",
    concepts: [
      { icon: "💱", title: "Spread Capture", simple: "Bid $2.48, ask $2.52. Round-trip captures $0.04 * size. 10K contracts * $0.02 = $20K/day." },
      { icon: "⚖️", title: "Inventory Management", simple: "Long 5K calls? Skew quotes to encourage selling. Inventory grows -> quotes lean away." },
      { icon: "📡", title: "Quote Architecture", simple: "Millions quotes/sec. Pricing -> quote gen -> FIX publisher. Sub-100us quote-to-wire." },
      { icon: "🚦", title: "Quote Protection", simple: "Kill switch: pull all quotes instantly. Rate limits. Quote stuffing defense." },
      { icon: "🎯", title: "Fair Value Models", simple: "BSM with calibrated surface. Adjusted for flow, order book imbalance, microstructure." },
      { icon: "🌊", title: "Flow Toxicity", simple: "Retail: noise, good for MMs. HFT: informed, brutal. Profile counterparties." },
      { icon: "📊", title: "MM P&L", simple: "Spread capture + inventory + hedging cost + theta. Most MMs structurally short vega." },
    ],
    terms: [{ t: "Bid-Ask", d: "MM captures" }, { t: "Inventory", d: "Current position" }, { t: "Quote-to-Wire", d: "Latency" }, { t: "Markout", d: "Post-fill movement" }],
    evt: "EVT interacts with MM quotes. AquaVol navigates MM ecosystems. Understanding MM = understanding your counterparty.",
    formula: "Base Fair Value:\nFV = BS(S, K, T, r, sigma_calibrated)\n\nInventory Skew:\nbid = FV - spread/2 - inventory_skew\nask = FV + spread/2 - inventory_skew\n\nOptimal Spread (Stoll):\nspread ~ sigma * sqrt(horizon) / flow_rate",
    code: "MM Quote Generator:\n1. Compute fair value from vol surface\n2. Calculate inventory skew factor\n3. spread = base_spread * (1 + 2*vol)\n4. bid = FV - spread/2 - inv_skew\n5. ask = FV + spread/2 - inv_skew\n6. Size = max(10, base * (1 - |inv|/limit))\n7. Publish via FIX market data",
    pitfalls: [
      { t: "Latency arbitrage", d: "Quote stale vs HFT. Hit systematically. Widen or upgrade." },
      { t: "Correlated inventory", d: "Long SPY + SPX + XLF calls. All same direction. One move kills all." },
      { t: "Model risk", d: "Wrong surface -> wrong FV -> systematic losses." },
      { t: "Untested kill switch", d: "Emergency: doesn't work. Firm-ending." },
    ],
    quiz: [
      { q: "MM profit on round trip:", opts: ["Bid", "Ask", "Spread * size", "Commission"], ans: 2, exp: "Captures ask - bid." },
      { q: "Long 5K calls:", opts: ["Raise bid", "Lower ask aggressive", "Skew both down", "No change"], ans: 2, exp: "Reduce position: skew away." },
      { q: "Adverse selection worst in:", opts: ["Retail", "HFT", "Bonds", "FX"], ans: 1, exp: "HFT always informed." },
      { q: "Kill switch:", opts: ["Profit", "Remove all quotes", "Cancel one", "Regulatory"], ans: 1, exp: "Emergency halt." },
      { q: "50us quote-to-wire:", opts: ["Slow", "Competitive", "Fast", "Irrelevant"], ans: 1, exp: "Competitive. Top: <10us." },
      { q: "Markout:", opts: ["Spread", "Adverse selection", "Model error", "Cost"], ans: 1, exp: "Post-fill movement." },
    ],
    scenarios: [
      { tag: "War", title: "Spread Compression", story: "Two MMs compete for SPY. Tighten $0.01. Match. $0.02 spreads eventually. One exits.", dev: "EVT benefits from tight spreads. Markouts reveal quality." },
      { tag: "Inventory", title: "EOD Flatten", story: "MM has 50K SPX delta by 3pm. Last hour: aggressive offload. Prices drift.", dev: "EVT sees this flow. Trade with or fade." },
      { tag: "Toxic", title: "Losing to HFT", story: "MM aggressive on NVDA. Markouts show one MPID hits bids before drops. Flag, widen for that MPID.", dev: "Counterparty analytics. MPID-level markouts." },
      { tag: "Outage", title: "45-Sec Quote Outage", story: "Pricing engine hangs. Stale quotes. Bad fills. Loss $850K.", dev: "Dead-man switch: no heartbeat -> auto-cancel quotes." },
      { tag: "Fair", title: "Surface Miscalibration", story: "MM shows 22%, market 24%. Filled heavily. -$300K before detection.", dev: "Monitor surface vs market. Alert on deviations." },
    ]
  },

  {
    emoji: "🧮", title: "Quant Models", sub: "Pricing engines & surface", color: C[8],
    intro: "Behind every option price is a model. Behind every Greek is a derivative. Quant models power EVT. You don't invent them, but MUST understand them.",
    concepts: [
      { icon: "🎲", title: "Black-Scholes", simple: "BSM (1973). Log-normal returns, constant sigma. All assumptions false, but THE quoting convention." },
      { icon: "🌊", title: "Heston Model", simple: "Stochastic vol. 5 params. Captures smile/skew. Production pricing engines use this or variant." },
      { icon: "🗺️", title: "Local Vol (Dupire)", simple: "sigma_LV(S,t) state-dependent. Exact surface fit. Poor forward dynamics. For exotics." },
      { icon: "🎯", title: "Calibration", simple: "Fit model to market surface. Daily 30-min batch. Non-linear optimization. Bad calibration = bad everything." },
      { icon: "🎪", title: "SVI / SABR", simple: "SVI: parametric vol surface. SABR: rates/FX. Arb-free. Superior to splines." },
      { icon: "🔬", title: "Monte Carlo", simple: "For exotics: simulate 100K+ paths. Slow but flexible. Variance reduction. GPU acceleration." },
      { icon: "📉", title: "Finite Differences", simple: "Solve option PDE. Faster than MC for American. Industry vanilla workhorse." },
    ],
    terms: [{ t: "BSM", d: "Vanilla pricing" }, { t: "Heston", d: "Stochastic vol" }, { t: "Dupire", d: "Local vol" }, { t: "SVI", d: "Surface param" }, { t: "Calibration", d: "Fit to market" }],
    evt: "EVT pricing uses calibrated surfaces. Every option = model output. Calibration failure = you're first responder.",
    formula: "BS Call: C = S*N(d1) - K*exp(-rT)*N(d2)\nd1 = [ln(S/K) + (r+sigma^2/2)T] / sigma*sqrt(T)\nd2 = d1 - sigma*sqrt(T)\n\nDupire Local Vol:\nsigma_LV^2 = [dC/dT + ...] / [0.5*K^2*d^2C/dK^2]\n\nSVI (per slice):\nsigma^2(k) = a + b*[rho(k-m) + sqrt((k-m)^2 + xi^2)]",
    code: "Calibration Pipeline:\n1. 7am: market data arrives\n2. Filter outliers, no-arb check\n3. Per expiry: fit SVI 5 params\n4. Build full 3D surface\n5. Cross-validate (butterfly, calendar)\n6. Publish to pricing engine\n7. 9am: traders get fresh surface\n\nIf calibration fails:\n- Alert operators\n- Fallback: yesterday's + adjustments\n- Flag uncertainty in UI",
    pitfalls: [
      { t: "Calibration instability", d: "Small moves -> param flips. Regularize." },
      { t: "Feller violation", d: "Heston: 2kt > sv^2. Enforce." },
      { t: "Surface arbitrage", d: "Splines -> butterfly arb. Use SVI/SABR." },
      { t: "MC variance", d: "100K paths +/-1%. Variance reduction mandatory." },
      { t: "American vs European", d: "BSM = European. American needs PDE." },
    ],
    quiz: [
      { q: "BSM assumes vol is:", opts: ["Stochastic", "Constant", "Jumping", "Seasonal"], ans: 1, exp: "Constant sigma. False." },
      { q: "Heston adds:", opts: ["Jumps", "Stochastic vol", "Stoch rate", "Stoch div"], ans: 1, exp: "Vol has own process." },
      { q: "Calibration done:", opts: ["Yearly", "Monthly", "Daily", "Real-time"], ans: 2, exp: "Daily pre-market." },
      { q: "MC for:", opts: ["Vanilla", "Path-dependent exotics", "Calls", "Bonds"], ans: 1, exp: "Flexible for path-dependent." },
      { q: "SVI is for:", opts: ["Pricing", "Surface parametrization", "Stocks", "Risk"], ans: 1, exp: "Arb-free vol surface." },
      { q: "Calibration quality matters because:", opts: ["Regulation", "Wrong Greeks", "Speed", "Aesthetics"], ans: 1, exp: "Downstream uses surface." },
    ],
    scenarios: [
      { tag: "Morning", title: "Daily Calibration", story: "7am. Data arrives. 30-min Heston fit. 500 SPX strikes x 15 expiries. Pre-open ready.", dev: "Handle delay, partial/failed calib, stale fallback." },
      { tag: "Crush", title: "Post-Fed Shift", story: "FOMC 2pm. Vol crushes 3 points. Emergency recalibration. New params 2:15pm.", dev: "Intraday recalibration. No stale prices, no double-count." },
      { tag: "Data", title: "Bad Data Day", story: "Feed hiccup 9:30-9:45. Bad IVs. Calibration garbage. Vega off 3x.", dev: "Data quality checks. Outlier detection. Fallback to yesterday." },
      { tag: "Model", title: "Rolling SVJ", story: "Replace Heston with SVJ. 6-month migration. Parallel pricing, compare.", dev: "Parallel engines. Comparison reports. Revert capability 30 days." },
      { tag: "Arb", title: "Butterfly Alert", story: "Monitor flags -$0.05 butterfly on NVDA. Trader checks — real. +$50K in 2 min.", dev: "No-arb monitor. Distinguish real arb vs data issue." },
    ]
  },

  {
    emoji: "⚖️", title: "Delta Hedging", sub: "Gamma scalping in practice", color: C[9],
    intro: "Theory: hedge continuously, costless. Practice: discrete, pay spreads, chase gamma. Delta hedging IS the job of vol traders.",
    concepts: [
      { icon: "📏", title: "Dynamic Hedging", simple: "Theory: continuous. Practice: every X min/points. Tighter = less error more cost." },
      { icon: "🎢", title: "Gamma Scalping", simple: "Long gamma + delta-hedged. Stock up -> sell. Stock down -> buy. Systematic. Works if realized > implied." },
      { icon: "💸", title: "Hedging Costs", simple: "Each hedge: spread + impact. 50 hedges/day * $0.50 = $25/contract/day. Theta compensates." },
      { icon: "⏰", title: "Hedge Frequency", simple: "Threshold: |delta| > $50K. Or time: every 15 min. High gamma -> more. Low liquidity -> less." },
      { icon: "🌊", title: "Realized vs Implied", simple: "P&L = 0.5*G*sum((dS)^2) - T*t. Profitable when realized > implied. Trader selects mispriced options." },
      { icon: "🕸️", title: "Hedge Error", simple: "BSM continuous, real discrete. Error scales sqrt(dt). Tighter reduces quadratically." },
      { icon: "📊", title: "Daily Rhythm", simple: "9:30 open, fast. 10:30-2 grinding. 2-3:30 news. 3:45-4 MOC. EOD: net of theta, did gamma win?" },
    ],
    terms: [{ t: "Dynamic Hedging", d: "Continuous delta adjustment" }, { t: "Gamma Scalping", d: "Rebalancing profit" }, { t: "Hedge Error", d: "Deviation from theoretical" }, { t: "Break-even", d: "sigma_IV * sqrt(dt)" }],
    evt: "Delta hedging = 30-50% of EVT flow. TWXO and AquaVol handle. Dashboards show delta real-time.",
    formula: "Gamma Scalping P&L:\nP&L = 0.5 * Gamma * sum((dS_i)^2) - Theta * T\n\nBreak-even:\nsigma_realized^2 = sigma_IV^2\n\nOptimal hedge threshold:\n|delta drift| > sqrt(2c * S * sigma / Gamma)\nWhere c = per-share spread cost\n\nExample: G=500, S=100, s=20%, c=$0.005\nThreshold = 1.4% drift",
    code: "Hedge logic:\ncurrent_delta = compute_book_delta()\ntarget = 0  # delta-neutral\ndrift = current_delta - target\n\nif abs(drift) > threshold:\n  hedge_qty = -drift\n  submit_order(UNDERLYING, hedge_qty,\n               algo='TWXO', urgency='FAST')\n  log_hedge(drift, cost_estimate)\n\nthreshold = sqrt(2*spread_cost*S*sigma/gamma)\nRecompute threshold daily based on regime.",
    pitfalls: [
      { t: "Overhedging in trends", d: "Steady rise: sell, sell, sell. Reverse never comes. Trending punishes tight hedging." },
      { t: "Underhedging in chop", d: "Oscillates. Wide threshold misses scalping." },
      { t: "Spread compound", d: "50 hedges * 250 days = 12,500/yr. Easily exceeds edge." },
      { t: "Stale Greeks", d: "Delta 5 min old. Off by 100 shares. Real-time critical." },
      { t: "Discrete futures rounding", d: "ES $50/point. Round = residual delta." },
    ],
    quiz: [
      { q: "Long gamma hedged profits:", opts: ["Rally", "Crash", "Big moves", "Flat"], ans: 2, exp: "Direction-agnostic." },
      { q: "Break-even: realized vol =", opts: ["0", "Implied", "Theta", "Zero"], ans: 1, exp: "Gamma P&L = theta." },
      { q: "Too frequent hedging:", opts: ["Better tracking", "Excessive costs", "Lower risk", "More gamma"], ans: 1, exp: "Each hedge pays spread." },
      { q: "Hedge error scales:", opts: ["dt", "sqrt(dt)", "1/dt", "dt^2"], ans: 1, exp: "Stdev ~ sqrt(dt)." },
      { q: "Which generates scalp profit?", opts: ["Unhedged", "Hedged long call", "Hedged short call", "Any"], ans: 1, exp: "Long gamma + hedge." },
      { q: "Weekend theta:", opts: ["1 day", "2", "3", "0"], ans: 2, exp: "3 charged, 2 trading days." },
    ],
    scenarios: [
      { tag: "Live", title: "Morning Scalp", story: "9:35. SPX +0.8%, -0.4%, +0.3%. Long-gamma: delta +$400K -> sell $400K. -$200K -> buy. +$50K in 25 min.", dev: "Real-time delta. Sub-second updates. One-click hedge." },
      { tag: "Bad", title: "Trend Killer", story: "AAPL $180->$195 over 2 days. Smooth trend. 20 hedges at higher prices. Never reverses. -$80K.", dev: "Dashboard shows realized/implied. Reduce gamma ahead of trends." },
      { tag: "Expiry", title: "Pin Day", story: "3:55pm. Massive gamma at $5000. Every 10 points = $1M shift. Hedge every 30 sec.", dev: "Expiry throughput 5-10x. Greek recalc faster. Capacity planning." },
      { tag: "Scalp", title: "Realized > Implied", story: "Choppy. +/-0.3% repeatedly. Realized 15%, implied 12%. 35 hedges profitable. +$120K -$40K theta.", dev: "Post-day analysis. Traders learn favored regimes." },
      { tag: "Dev", title: "Hedge Execution UX", story: "Trader sees +$250K. Wants instant hedge. One-click vs auto-threshold.", dev: "Build one-click. 30 sec * 50 hedges = major win." },
    ]
  },

  {
    emoji: "🛡️", title: "Risk Management", sub: "VaR, stress, capital", color: C[10],
    intro: "Every desk lives within risk framework. Limits, VaR, stress tests, capital. Desk wants more, risk wants less. EVT sits in middle.",
    concepts: [
      { icon: "🎯", title: "Value-at-Risk", simple: "99% 1-day VaR $5M = 99% days < $5M loss. 1% exceed. Historical, parametric, or MC. Banking standard." },
      { icon: "📉", title: "Expected Shortfall", simple: "Avg loss in worst 2.5%. Sub-additive. FRTB uses ES at 97.5%. Captures tail better." },
      { icon: "💥", title: "Stress Testing", simple: "Historical (Lehman, COVID). Hypothetical (SPX -10%, VIX +30). Desk must survive. Reveals risk VaR misses." },
      { icon: "📊", title: "Greek Limits", simple: "Delta, vega, gamma limits. Breach = blocked. Set by Risk Mgmt." },
      { icon: "🏛️", title: "Regulatory Capital", simple: "FRTB: IMA vs Standardized. Options = high capital (non-linearity). Cost ~10%/yr." },
      { icon: "⚡", title: "Real-Time Monitoring", simple: "Pre-trade <1ms. Post-trade aggregation. EOD batch: MC VaR, stress, regulatory." },
      { icon: "🚨", title: "Kill Switches", simple: "Hard never-exceeded limits. Breach = halt. Tested quarterly." },
    ],
    terms: [{ t: "VaR", d: "X% day loss" }, { t: "ES", d: "Tail loss average" }, { t: "FRTB", d: "Basel III" }, { t: "Stress", d: "Extreme scenario" }, { t: "Kill Switch", d: "Emergency halt" }],
    evt: "EVT is risk system's data source. Miscalculate = wrong checks. When risk says 'blocked' — EVT numbers.",
    formula: "Parametric VaR:\nVaR = z * sigma_portfolio * sqrt(dt)\nz(99%) = 2.33, z(97.5%) = 1.96\n\nExpected Shortfall:\nES = E[L | L > VaR]\n\nHistorical VaR:\nSort P&L history, take percentile\n\nFRTB Capital:\nCapital = k * ES_stressed * LH",
    code: "Risk Pipeline:\nNightly batch:\n1. Load all positions\n2. Load market data\n3. 200 stress scenarios\n4. Revalue per scenario\n5. Compute VaR, ES\n6. Generate reports\n7. 7am: ready for head of risk\n\nRuntime: 2 hrs on cluster\nFailure: critical — blocks trading",
    pitfalls: [
      { t: "Linear VaR on convex book", d: "Parametric underestimates tail. Use MC." },
      { t: "Stress coverage", d: "Historical only misses novel. Add hypothetical." },
      { t: "Correlation breaks", d: "Calm 0.3, crash 0.95. Stress must capture." },
      { t: "Risk stability", d: "Small move -> VaR +20%. Smooth by weighting." },
      { t: "Alert fatigue", d: "False positives ignored. Accuracy matters." },
    ],
    quiz: [
      { q: "99% VaR $5M:", opts: ["Always $5M", "99% days <$5M", "Max $5M", "Expected"], ans: 1, exp: "99% days below. Nothing about tail." },
      { q: "ES at 97.5%:", opts: ["Same as VaR", "Less", "Tail above VaR", "Max"], ans: 2, exp: "Conditional tail mean." },
      { q: "FRTB uses:", opts: ["99% VaR", "ES 97.5%", "Historical", "No capital"], ans: 1, exp: "ES replaced VaR." },
      { q: "Stress captures what VaR misses because:", opts: ["Daily", "Extreme scenarios", "Wrong", "Regulatory"], ans: 1, exp: "Tests tails explicitly." },
      { q: "Options capital-intensive because:", opts: ["Liquidity", "Non-linearity", "Fees", "Settlement"], ans: 1, exp: "Convex = high stress P&L." },
      { q: "Real-time risk latency:", opts: ["1 sec", "100ms", "<1ms", "EOD"], ans: 2, exp: "Sub-ms required." },
      { q: "Crash correlation:", opts: ["0", "Same", "1", "Negative"], ans: 2, exp: "Coordinated selling." },
    ],
    scenarios: [
      { tag: "VaR", title: "Morning Briefing", story: "7am. VaR $4.2M, ES $6.8M, COVID stress -$12M. All within limits.", dev: "Overnight batch. 500K positions x 200 scenarios." },
      { tag: "Breach", title: "Vega 2:47 PM", story: "Vol spike. Vega $450K->$510K. Alert. Trade blocked. Emergency reduction.", dev: "<100ms monitoring. Block to order gateway." },
      { tag: "Stress", title: "Fed CCAR", story: "SPX -30%, VIX +40, corr->1. EVT stress engine: -$85M firm-wide.", dev: "Massive infra. Thousands of scenarios. Auditable." },
      { tag: "Kill", title: "9:32 AM Kill Switch", story: "Algo bug. $2M unintended in 90 sec. Kill hit. All cancelled.", dev: "Instant, wide, reliable. Test regularly." },
      { tag: "Dev", title: "VaR Stability", story: "Traders complain: VaR +30% no position change. Stale correlation. Rolling average. Stable +/-5%.", dev: "Stability is a feature. Explain changes." },
    ]
  },

  {
    emoji: "🎭", title: "Exotics", sub: "Where flow originates", color: C[11],
    intro: "Most EVT flow comes from STRUCTURED PRODUCTS. Wealth clients buy complex payoffs. Structured desks hedge via vanillas through EVT.",
    concepts: [
      { icon: "🎢", title: "Autocallables", simple: "8% coupon if SPX > 100% any quarter. 70% knock-in barrier triggers downside. $10B/yr issued. Major hedging flow." },
      { icon: "🛡️", title: "Principal Protected", simple: "Zero-coupon bond + call option. Capital guaranteed + upside. Popular with retirees." },
      { icon: "🔑", title: "Barrier Options", simple: "Knock-out: cheaper call, disappears if hit. Knock-in: activates if hit. Path-dependent." },
      { icon: "🧮", title: "Worst-of Baskets", simple: "Payoff on worst performer. Yield enhancement. Multi-dim MC. Correlation is key." },
      { icon: "🎯", title: "Variance Swaps", simple: "Pay realized variance minus strike. Pure vol exposure. Replicable via 1/K^2 options." },
      { icon: "📈", title: "Dispersion", simple: "Sell correlation. Short index, long singles. EVT's systematic exotic." },
      { icon: "🔗", title: "Exotic -> Vanilla Flow", simple: "Exotic desk hedges via EVT. Predictable: month-end, barriers, coupons. Forecasting = edge." },
    ],
    terms: [{ t: "Autocallable", d: "Auto-terminating" }, { t: "Barrier Option", d: "Activated at price" }, { t: "Worst-of", d: "On worst performer" }, { t: "Variance Swap", d: "Realized variance" }],
    evt: "Most EVT flow from structured products. Predictable patterns. Advanced traders anticipate. Forecasting = edge.",
    formula: "Barrier (Knock-Out Call):\nC_KO = C_vanilla - C_reflection\n\nVariance Swap Replication:\nK_var^2 = (2/T) * integral of OTM options weighted 1/K^2\n\nImplied Correlation:\nrho_imp = (sigma_idx^2 - sum(w^2*sigma^2)) / (2 * sum(w*w*sigma*sigma))",
    code: "Autocallable Monte Carlo:\n1. Simulate N paths of underlying\n2. At each observation date:\n   - If S > KO barrier: pay coupon, stop\n3. At maturity:\n   - If S > S0 or !barrier_hit: par\n   - Else: S/S0 (downside)\n4. Discount all payoffs\n5. Average -> fair value\n\nRuntime: 45 min for 500K paths",
    pitfalls: [
      { t: "Barrier monitoring", d: "Discrete vs continuous. Different prices." },
      { t: "Model risk", d: "Heston vs local vol give different. Reserve explicit." },
      { t: "Correlation breakdown", d: "0.6 -> 0.95 in stress. Hedges fail." },
      { t: "Near-barrier gamma", d: "Infinite gamma at barrier. Hedge error huge." },
    ],
    quiz: [
      { q: "Autocallable triggers when:", opts: ["Below strike", "Above barrier", "Time expires", "Trader decides"], ans: 1, exp: "Auto-terminates if > barrier at obs." },
      { q: "KO call vs regular:", opts: ["More expensive", "Cheaper", "Same", "N/A"], ans: 1, exp: "Can disappear = cheaper." },
      { q: "Variance swap pays:", opts: ["Fixed", "S", "RV - K", "IV"], ans: 2, exp: "Realized variance minus strike." },
      { q: "Dispersion = short:", opts: ["Vol", "Correlation", "Rates", "Divs"], ans: 1, exp: "Short implied correlation." },
      { q: "Barriers hard because:", opts: ["No market", "Infinite gamma", "Liquidity", "Regulation"], ans: 1, exp: "Gamma explodes at barrier." },
      { q: "PPN contains:", opts: ["Stock", "ZCB + call", "Var swap", "CDS"], ans: 1, exp: "Zero-coupon + option." },
    ],
    scenarios: [
      { tag: "Issue", title: "Autocallable Launch", story: "Wealth desk: $100M autocallable on SPX. Hedging: short vol + vanna. EVT trade of the day.", dev: "Predictable flow. Forecasting shows when. Front-run profitably." },
      { tag: "Barrier", title: "Knock-Out Event", story: "Japanese autocallable on Nikkei. Nikkei -8%, barrier at -8.5%. Nearly KI. Hedging adjusts.", dev: "Real-time barrier monitoring. UI: proximity 5%." },
      { tag: "Roll", title: "Month-End", story: "Last Thursday. 20 notes roll. $400M new + $300M closing. 30 minutes.", dev: "Capacity planning. Scheduled windows." },
      { tag: "Crash", title: "2020 Barriers", story: "COVID. 70% barriers hit. Thousands knock in simultaneously. $10B vega shifts overnight.", dev: "Spike handling tested. Systems that didn't fail won share." },
      { tag: "Dispersion", title: "Systematic Basket", story: "Short SPX vol, long 20 components. $50M capital. $15M target P&L.", dev: "Dispersion module = exotic framework. Multi-leg, correlation tracking." },
    ]
  },

  {
    emoji: "🏗️", title: "EVT Architecture", sub: "System design", color: C[12],
    intro: "EVT is a distributed system with strict latency, reliability, correctness. TBs of data, 1000s of orders, feeds everything downstream.",
    concepts: [
      { icon: "🏛️", title: "The Stack", simple: "Client (React blotter). App (order, position, risk, pricing). MD ingestion (binary). FIX gateway. Risk gateway. Recon." },
      { icon: "📡", title: "Market Data", simple: "FIX/FAST/ITCH/SBE. 1M+ events/sec peak. Store kdb+/Redis. Deliver via pub/sub." },
      { icon: "⚡", title: "Order Path", simple: "Click -> UI -> builder -> risk -> SOR -> FIX -> exchange. Each hop 1-5ms. Total <50ms UX." },
      { icon: "💾", title: "Greek Aggregation", simple: "10K+ positions, live Greeks. Incremental updates. In-memory + persistent for history." },
      { icon: "🔀", title: "Async Messaging", simple: "Orders sync, trades async, MD pub/sub. Kafka for events. Clear ownership." },
      { icon: "📈", title: "Scaling", simple: "Read-heavy: cache. Write-heavy: partition. Stateful: shard. Peak: 10x normal." },
      { icon: "🛡️", title: "Reliability", simple: "Redundant paths. Persisted-before-sent. Hot standby. Chaos engineering. Monitoring." },
    ],
    terms: [{ t: "Tickplant", d: "MD store" }, { t: "FIX Gateway", d: "Order translation" }, { t: "Pub/Sub", d: "Message dist" }, { t: "Idempotent", d: "Retry-safe" }],
    evt: "This IS EVT. Every feature within this architecture. Understanding whole = seeing ripple effects.",
    formula: "Little's Law: L = lambda * W\nL = items in system\nlambda = arrival rate\nW = wait time\n\nExample: 1000 ord/sec, 5ms proc\nL = 1000 * 0.005 = 5 in flight\n\nAvailability: A = MTBF / (MTBF + MTTR)\n99.9% = 8.76 hrs/yr\n99.99% = 52 min/yr",
    code: "Typical latencies (good):\nUI event -> Order object: 1-5ms\nOrder validation: <1ms\nRisk check: <1ms\nSOR routing: 1-2ms\nFIX serialize: <1ms\nNetwork to exchange: 1-15ms\nExchange processing: 1-5ms\nACK return path: same as above\n\nTotal: 10-50ms click-to-ACK\nHFT benchmark: <10us",
    pitfalls: [
      { t: "Shared mutable state", d: "Globals, race conditions. Immutable or locking." },
      { t: "Silent message loss", d: "At-least-once + dedup. Persist before send." },
      { t: "Clock drift", d: "Services disagree on time. NTP + PTP." },
      { t: "Cascading failures", d: "Retries pile up. Circuit breakers." },
      { t: "Monitoring gaps", d: "Can't see = broken. Be paranoid." },
    ],
    quiz: [
      { q: "Critical latency:", opts: ["Order to wire", "Page load", "Search", "Build"], ans: 0, exp: "Every ms = money." },
      { q: "Pre-trade risk:", opts: ["5 min", "1 sec", "<1ms", "EOD"], ans: 2, exp: "Sub-ms required." },
      { q: "99.9% availability:", opts: ["36 hrs", "8.76 hrs", "1 min", "Zero"], ans: 1, exp: "8.76 hrs/yr." },
      { q: "MD peak rate:", opts: ["Thousands", "Tens of thousands", "Millions", "Billions"], ans: 2, exp: "Options x 16 exchanges x ticks." },
      { q: "Idempotent critical because:", opts: ["Simpler", "Prevent double-count on retry", "Regulatory", "Faster"], ans: 1, exp: "Same message twice shouldn't double-count." },
      { q: "Amdahl's Law limits:", opts: ["Processors", "Sequential fraction", "Latency", "Memory"], ans: 1, exp: "Sequential parts bound speedup." },
    ],
    scenarios: [
      { tag: "Design", title: "New Greek Display", story: "Head trader wants vanna + volga real-time. +20% compute.", dev: "Profile first. Vol surface dominates. Ship it." },
      { tag: "Incident", title: "9:45 AM Outage", story: "Order service hangs 22 sec. 47 orders stuck. Memory leak + GC pause.", dev: "Restart, investigate, profile. Post-mortem doc." },
      { tag: "Scale", title: "Expiry Friday", story: "Volume 8x normal. Blotter crawls. Traders reload.", dev: "Capacity plan, cache, reduce queries." },
      { tag: "Rewrite", title: "Legacy Gateway", story: "10yr old C++. Must scale 1K -> 5K orders/sec. Can't modify.", dev: "Strangler fig. New service, compare results. 6-month." },
      { tag: "Debug", title: "Phantom Trade", story: "Blotter shows trade, Risk shows nothing. Race condition in publisher. Recon break.", dev: "Persist-before-publish. Event sourcing." },
    ]
  },

  {
    emoji: "🖱️", title: "Click Trading", sub: "Single-leg, multi-leg & strategies", color: C[14],
    intro: "Click trading is EVT's manual side — trader sees a price, clicks to trade. Two structural modes (single-leg, multi-leg) and multiple strategies (DMA, Price Limit, AquaVol, AquaPrice).",
    concepts: [
      { icon: "1️⃣", title: "Single-Leg Mode", simple: "One option, one order. Buy 500 AAPL calls. 60-70% of EVT click trades. One FIX NewOrderSingle." },
      { icon: "🔗", title: "Multi-Leg Mode", simple: "Multiple options as one strategy. Straddle, spread, dispersion. Shared strategy ID. Legs execute together." },
      { icon: "🎯", title: "DMA", simple: "Direct Market Access. Bypass SOR, send to specific venue. For venue rebates, MM obligations. Power tool." },
      { icon: "📌", title: "Price Limit", simple: "Standard limit order. Max price to pay / min to receive. Default for most click trades. Never market orders." },
      { icon: "🌊", title: "AquaVol", simple: "Vol-adaptive. High vol -> widen, slow. Low vol -> tighten, aggressive. For large click orders in elevated vol." },
      { icon: "💲", title: "AquaPrice", simple: "Price-seeking. Monitors NBBO across venues. Posts at mid, steps toward offer if stuck. Best-price optimization." },
      { icon: "⚖️", title: "Choosing Strategy", simple: "DMA: specific venue. Limit: standard. AquaVol: size + vol. AquaPrice: best price, willing to wait." },
    ],
    terms: [{ t: "DMA", d: "Direct to venue" }, { t: "Price Limit", d: "Standard limit" }, { t: "AquaVol", d: "Vol-adaptive" }, { t: "AquaPrice", d: "Price-seeking" }, { t: "Single-Leg", d: "One option" }, { t: "Multi-Leg", d: "Strategy order" }, { t: "Legged Out", d: "Incomplete strategy" }],
    evt: "Click trading is high-touch. Trade ticket UI is where traders spend their day. Mode + strategy selection = entirely your code. Slow ticket = angry traders.",
    formula: "Order Types:\n\nPrice Limit:\n  Buy fills if ask <= limit\n  Sell fills if bid >= limit\n\nDMA: direct to named exchange\n  No SOR routing delay\n  Venue selection = your risk\n\nAquaVol participation:\n  p = p_base * f(sigma, spread)\n  High vol -> p drops\n\nAquaPrice logic:\n  1. Post at mid (passive)\n  2. Wait N seconds\n  3. Step toward NBBO by delta\n  4. Aggress if still stuck\n\nMulti-leg net price:\n  Net = sum(leg_limit * ratio * side)",
    code: "Strategy selection by FIX tags:\n\nPrice Limit: base NewOrderSingle\n  No algo tags\n\nDMA additions:\n  100=ExDestination (CBOE/PHLX/ISE)\n  9300=DMA\n\nAquaVol additions:\n  9200=AQUAVOL\n  9202=Urgency (1/2/3)\n  9210=Vol Threshold\n\nAquaPrice additions:\n  9200=AQUAPRICE\n  9220=Passive Wait Seconds\n  9221=Step Size\n\nMulti-Leg:\n  35=AB (NewOrderMultileg)\n  555=NoLegs\n  Per leg: 600,608,612,610,624,623\n  9000=Strategy ID",
    pitfalls: [
      { t: "DMA venue mistake", d: "Sends to PHLX, CBOE has $0.05 better. Eats the difference. Show best venue price in ticket." },
      { t: "AquaVol too passive", d: "Urgency=1 in fast market. Holds back. Order never fills. Show urgency indicator." },
      { t: "AquaPrice too slow", d: "60-sec passive wait. Market moves away. Tune per symbol liquidity." },
      { t: "Net vs per-leg price", d: "Trader thinks $5.00 net, entered $5.00 per leg ($10 net). Display clearly." },
      { t: "Legged-out state", d: "Leg 1 fills, leg 2 rejects. Trader has naked leg. State machine must catch." },
      { t: "Strategy unavailable", d: "AquaVol not all products. AquaPrice not pre-open. DMA only with membership. Disable in UI." },
    ],
    quiz: [
      { q: "Single-leg mode sends:", opts: ["NewOrderMultileg", "NewOrderSingle", "MDRequest", "ExecReport"], ans: 1, exp: "One FIX MsgType D." },
      { q: "DMA differs by:", opts: ["Better price", "Bypass SOR to venue", "Auto-hedge", "Larger size"], ans: 1, exp: "Direct to named exchange." },
      { q: "AquaPrice optimizes:", opts: ["Speed", "Fill price across venues", "Vol", "Size"], ans: 1, exp: "NBBO-seeking, mid-posting." },
      { q: "AquaVol slows when:", opts: ["Rally", "Vol high", "Large size", "Late"], ans: 1, exp: "High vol = adverse selection." },
      { q: "Multi-leg needed for:", opts: ["Size >100", "Straddle/spread", "High vol", "DMA"], ans: 1, exp: "Links legs as strategy." },
      { q: "Legged out means:", opts: ["Expired", "Some legs filled, others not", "DMA failed", "Wrong venue"], ans: 1, exp: "Partial strategy." },
      { q: "2000 SPX in high vol best:", opts: ["Limit", "DMA", "AquaVol", "Market"], ans: 2, exp: "Adapts to vol regime." },
      { q: "AquaPrice passive phase:", opts: ["Cancelled", "Post at mid, wait for cross", "Hold to close", "DMA"], ans: 1, exp: "Posts at mid, waits natural cross." },
    ],
    scenarios: [
      { tag: "Limit", title: "Standard AAPL", story: "Trader: 300 AAPL calls at $2.52. Price Limit. Fills at $2.51 after 8 min. Cost $75,300.", dev: "Simple single-leg. No algo tags. Order rests in book." },
      { tag: "AquaPrice", title: "SPX Straddle", story: "500 SPX 5000 straddles, net $45 limit. AquaPrice: $44.90 mid, $44.95, fills 4 min at $44.93 avg.", dev: "Multi-leg FIX AB. Net limit. AquaPrice on strategy." },
      { tag: "DMA", title: "MM Rebate", story: "MM on PHLX. 200 SPY puts direct to PHLX for rebate. DMA bypasses SOR. 50x/day.", dev: "ExDestination=PHLX. Direct FIX gateway, not SOR." },
      { tag: "AquaVol", title: "Dispersion in Stress", story: "VIX 28. Buy 1000 NVDA calls. AquaVol drops participation to 5% (normal 15%). 90 min vs 30. IS 2bps vs 15bps.", dev: "Build dashboard: current participation, vol reading, algo reasoning." },
      { tag: "Spread", title: "SPX Put Spread Best Price", story: "1000 SPX bear put spreads, $8.50 limit. AquaPrice posts mid $8.20, natural cross 300. Steps, fills rest. Avg $8.28.", dev: "Multi-leg + AquaPrice = most sophisticated. Build P&L analytics: 'Saved $X.'" },
      { tag: "Broken", title: "When Straddle Breaks", story: "500 SPX straddles net $40 limit. Call fills @ $22. Market moves $3. Put offered $21, net $43. Put can't fill. Legged out: 500 naked calls.", dev: "State machine: LEGGED_OUT -> pause, alert, options: Cancel call / Update limit / Manual put. Timer auto-alerts." },
    ]
  },
];

const ADV = MODS.map(m => ({
  intro: m.intro + " Advanced perspective: mathematical formalism, model derivations, and edge cases.",
  concepts: m.concepts.map(c => ({ ...c, title: c.title + " (Deep Dive)" }))
}));

const TIMELINE = [
  { time: "6:30", label: "Pre-Market", desc: "Check overnight vol, review expiries", icon: "☀️", color: "#f59e0b" },
  { time: "7:00", label: "Calibration", desc: "Surface batch completes", icon: "🧮", color: C[8] },
  { time: "7:30", label: "Morning Meeting", desc: "P&L attribution, today's plan", icon: "📋", color: C[0] },
  { time: "8:00", label: "Order Entry", desc: "Configure TWXO/AquaVol", icon: "⌨️", color: C[1] },
  { time: "9:30", label: "Market Open", desc: "Execute, react to opening vol", icon: "🔔", color: "#10b981" },
  { time: "10:00", label: "Delta Hedge", desc: "Rebalance after moves", icon: "⚖️", color: C[9] },
  { time: "11:00", label: "Dispersion Rebalance", desc: "Adjust baskets", icon: "🌐", color: C[3] },
  { time: "14:00", label: "Intraday Flow", desc: "Structured hedging", icon: "📊", color: C[11] },
  { time: "14:30", label: "Risk Check", desc: "Midday VaR", icon: "🛡️", color: C[10] },
  { time: "15:45", label: "MOC Hedge", desc: "Final adjustments", icon: "⏱️", color: C[2] },
  { time: "16:15", label: "P&L Explain", desc: "Greek attribution", icon: "💰", color: C[6] },
  { time: "17:00", label: "EOD Recon", desc: "EVT -> Murex", icon: "✅", color: C[5] },
  { time: "18:00", label: "Stress Tests", desc: "Nightly scenarios", icon: "🔬", color: C[10] },
  { time: "22:00", label: "Batch Jobs", desc: "Tomorrow's surface prep", icon: "🌙", color: C[8] },
];

const CHIPS = ["Explain like a developer", "Real desk example", "Connection to EVT?", "Common beginner mistake?"];

const payoff = (K, p) => Array.from({ length: 41 }, (_, i) => { const S = 80 + i; return { S, call: +(Math.max(S - K, 0) - p).toFixed(2), put: +(Math.max(K - S, 0) - p).toFixed(2) }; });
const VOL_D = [22,23,21,24,26,25,23,22,24,25,26,28,27,25,24,23,22,21,23,24,25,24,22,21,20,22,23,25,24,23].map((iv, i) => ({ day: i + 1, iv, rv: [16,17,15,18,19,18,16,15,17,18,19,21,20,18,17,16,15,14,16,17,18,17,15,14,13,15,16,18,17,16][i] }));
const deltaD = () => Array.from({ length: 41 }, (_, i) => { const S = 80 + i, m = (S - 100) / 15, d = +(1 / (1 + Math.exp(-m * 2.5 - 0.05))).toFixed(3); return { S, callDelta: d, putDelta: +(d - 1).toFixed(3), gamma: +(Math.exp(-m * m * 3) * 0.35).toFixed(3) }; });
const stratD = () => Array.from({ length: 41 }, (_, i) => { const S = 80 + i, K = 100; return { S, longCall: +(Math.max(S - K, 0) - 5).toFixed(2), straddle: +(Math.max(S - K, 0) + Math.max(K - S, 0) - 10).toFixed(2), spread: +(Math.min(Math.max(S - K, 0), 10) - 3).toFixed(2), shortPut: +(4 - Math.max(K - S, 0)).toFixed(2) }; });
const ALGO_D = [180, 210, 195, 205, 190, 215, 200, 185, 220, 200].map((f, i) => ({ t: `${(i + 1) * 12}m`, filled: f }));
const PNL_D = [{ name: "Delta", val: 220 }, { name: "Theta", val: 40 }, { name: "Gamma", val: 15 }, { name: "Vega", val: -80 }, { name: "Other", val: -15 }];
const MM_D = Array.from({ length: 20 }, (_, i) => ({ t: i, bid: 99.95 + Math.sin(i / 3) * 0.02, ask: 100.05 + Math.sin(i / 3) * 0.02, mid: 100 + Math.sin(i / 3) * 0.02 }));
const CALIB_D = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].map(k => ({ k, iv: 22 + Math.pow(k, 2) * 30 + k * (-5) }));
const GAMMA_D = Array.from({ length: 30 }, (_, i) => ({ day: i + 1, pnl: Math.sin(i / 3) * 200 + i * 10 - 100 + Math.random() * 50 }));
const VAR_D = Array.from({ length: 50 }, (_, i) => ({ day: i, pnl: (Math.random() - 0.5) * 400 + Math.sin(i / 20) * 100 }));
const AUTO_D = Array.from({ length: 100 }, (_, i) => { const t = i / 100; const S = 100 * Math.exp(0.1 * t + 0.2 * Math.sin(t * 10) * Math.sqrt(t)); return { t: +(t * 12).toFixed(1), S: +S.toFixed(1) }; });
const LATENCY_D = [{ stage: "UI", ms: 5 }, { stage: "Order Build", ms: 3 }, { stage: "Risk Check", ms: 1 }, { stage: "SOR", ms: 2 }, { stage: "FIX Gateway", ms: 4 }, { stage: "Exchange", ms: 15 }, { stage: "ACK Return", ms: 20 }];
const CLICK_D = [{ name: "Price Limit", speed: 90, impact: 30 }, { name: "DMA", speed: 95, impact: 25 }, { name: "AquaVol", speed: 50, impact: 15 }, { name: "AquaPrice", speed: 40, impact: 10 }, { name: "Market", speed: 100, impact: 80 }];

const TT = { background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 11, boxShadow: "0 2px 8px rgba(0,0,0,.08)" };

function Ch0() { const [K, setK] = useState(100); const [sh, setSh] = useState("both"); const data = payoff(K, 5); return (<div><div style={{ display: "flex", gap: 10, marginBottom: 10, alignItems: "center", flexWrap: "wrap" }}><div style={{ display: "flex", alignItems: "center", gap: 7 }}><span style={{ fontSize: 11, color: "#64748b", fontWeight: 600 }}>Strike: <strong style={{ color: "#0f172a" }}>${K}</strong></span><input type="range" min={85} max={115} value={K} onChange={e => setK(+e.target.value)} style={{ width: 80, accentColor: C[0] }} /></div>{["call", "put", "both"].map(s => <button key={s} onClick={() => setSh(s)} style={{ padding: "3px 10px", borderRadius: 20, border: `1px solid ${sh === s ? C[0] : "#e2e8f0"}`, fontSize: 10, fontWeight: 600, cursor: "pointer", background: sh === s ? C[0] : "#fff", color: sh === s ? "#fff" : "#94a3b8" }}>{s.charAt(0).toUpperCase() + s.slice(1)}</button>)}</div><ResponsiveContainer width="100%" height={190}><LineChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" /><XAxis dataKey="S" tickFormatter={v => `$${v}`} tick={{ fontSize: 10 }} interval={4} /><YAxis tickFormatter={v => `$${v}`} tick={{ fontSize: 10 }} /><Tooltip contentStyle={TT} /><ReferenceLine y={0} stroke="#94a3b8" /><ReferenceLine x={K} stroke="#cbd5e1" strokeDasharray="4 4" />{(sh === "call" || sh === "both") && <Line type="monotone" dataKey="call" stroke={C[0]} dot={false} strokeWidth={2.5} />}{(sh === "put" || sh === "both") && <Line type="monotone" dataKey="put" stroke="#ef4444" dot={false} strokeWidth={2.5} />}</LineChart></ResponsiveContainer></div>); }

function Ch1() { return (<div><div style={{ display: "flex", gap: 14, marginBottom: 8, fontSize: 11 }}><span style={{ color: C[1] }}>● IV</span><span style={{ color: "#f59e0b" }}>● RV</span></div><ResponsiveContainer width="100%" height={190}><AreaChart data={VOL_D} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" /><XAxis dataKey="day" tick={{ fontSize: 10 }} tickFormatter={v => `D${v}`} interval={4} /><YAxis tick={{ fontSize: 10 }} tickFormatter={v => `${v}%`} domain={[10, 32]} /><Tooltip contentStyle={TT} /><Area type="monotone" dataKey="iv" stroke={C[1]} fill="#e0f2fe" strokeWidth={2} fillOpacity={0.6} /><Area type="monotone" dataKey="rv" stroke="#f59e0b" fill="#fef9c3" strokeWidth={2} fillOpacity={0.8} /></AreaChart></ResponsiveContainer></div>); }

function Ch2() { const [v, setV] = useState("delta"); const data = deltaD(); return (<div><div style={{ display: "flex", gap: 6, marginBottom: 10 }}>{[["delta", "Delta"], ["gamma", "Gamma"]].map(([k, l]) => <button key={k} onClick={() => setV(k)} style={{ padding: "3px 12px", borderRadius: 20, border: `1px solid ${v === k ? C[2] : "#e2e8f0"}`, fontSize: 10, fontWeight: 600, cursor: "pointer", background: v === k ? C[2] : "#fff", color: v === k ? "#fff" : "#94a3b8" }}>{l}</button>)}</div><ResponsiveContainer width="100%" height={190}><LineChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" /><XAxis dataKey="S" tickFormatter={x => `$${x}`} tick={{ fontSize: 10 }} interval={4} /><YAxis tick={{ fontSize: 10 }} domain={v === "gamma" ? [0, 0.5] : [-1.1, 1.1]} /><Tooltip contentStyle={TT} /><ReferenceLine y={0} stroke="#94a3b8" /><ReferenceLine x={100} stroke="#e2e8f0" strokeDasharray="4 4" />{v === "delta" ? <><Line type="monotone" dataKey="callDelta" stroke={C[2]} dot={false} strokeWidth={2.5} /><Line type="monotone" dataKey="putDelta" stroke={C[0]} dot={false} strokeWidth={2} strokeDasharray="5 3" /></> : <Line type="monotone" dataKey="gamma" stroke={C[3]} dot={false} strokeWidth={2.5} />}</LineChart></ResponsiveContainer></div>); }

function Ch3() { const [a, setA] = useState({ longCall: true, straddle: true, spread: false, shortPut: false }); const data = stratD(); const L = [{ k: "longCall", l: "Long Call", c: C[0] }, { k: "straddle", l: "Straddle", c: C[3] }, { k: "spread", l: "Bull Spread", c: C[2] }, { k: "shortPut", l: "Short Put", c: C[6] }]; return (<div><div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 10 }}>{L.map(({ k, l, c }) => <button key={k} onClick={() => setA(p => ({ ...p, [k]: !p[k] }))} style={{ padding: "3px 10px", borderRadius: 20, border: `1px solid ${a[k] ? c : "#e2e8f0"}`, fontSize: 10, fontWeight: 600, cursor: "pointer", background: a[k] ? c : "#fff", color: a[k] ? "#fff" : "#94a3b8" }}>{l}</button>)}</div><ResponsiveContainer width="100%" height={190}><LineChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" /><XAxis dataKey="S" tickFormatter={x => `$${x}`} tick={{ fontSize: 10 }} interval={4} /><YAxis tickFormatter={x => `$${x}`} tick={{ fontSize: 10 }} /><Tooltip contentStyle={TT} /><ReferenceLine y={0} stroke="#94a3b8" /><ReferenceLine x={100} stroke="#e2e8f0" strokeDasharray="4 4" />{L.map(({ k, l, c }) => a[k] && <Line key={k} type="monotone" dataKey={k} stroke={c} dot={false} strokeWidth={2.5} />)}</LineChart></ResponsiveContainer></div>); }

function Ch4() { return (<div><ResponsiveContainer width="100%" height={190}><BarChart data={ALGO_D} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" /><XAxis dataKey="t" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} /><Tooltip contentStyle={TT} /><ReferenceLine y={200} stroke={C[4]} strokeDasharray="4 4" /><Bar dataKey="filled" radius={[3, 3, 0, 0]}>{ALGO_D.map((d, i) => <Cell key={i} fill={Math.abs(d.filled - 200) <= 10 ? "#10b981" : C[4]} />)}</Bar></BarChart></ResponsiveContainer></div>); }

function Ch5() { const [s, setS] = useState(0); const steps = [{ l: "Click Send", c: C[5], i: "🖱️" }, { l: "FIX->Exchange", c: "#0891b2", i: "📤" }, { l: "Ack", c: "#d97706", i: "✅" }, { l: "Partial", c: "#f59e0b", i: "⚡" }, { l: "Filled", c: "#10b981", i: "🎯" }]; const details = ["MsgType=D, 55=AAPL, 38=500, 44=2.50", "49=EVT, 56=CBOE, 11=ClOrdID123", "35=8, 39=0 (New), 37=ExchID456", "35=8, 39=1 (Partial), 14=500, 6=2.49", "35=8, 39=2 (Filled), 14=1000, 6=2.495"]; return (<div><div style={{ display: "flex", gap: 2, marginBottom: 12, overflowX: "auto" }}>{steps.map((st, i) => (<div key={i} style={{ display: "flex", alignItems: "center", flex: 1, minWidth: 0 }}><div onClick={() => setS(i)} style={{ flex: 1, padding: "7px 3px", textAlign: "center", cursor: "pointer", borderRadius: 6, border: `2px solid ${s === i ? st.c : "#e2e8f0"}`, background: s === i ? `${st.c}0c` : "#fafbfd" }}><div style={{ fontSize: 14 }}>{st.i}</div><div style={{ fontSize: 9, fontWeight: 700, color: s === i ? st.c : "#94a3b8" }}>{st.l}</div></div>{i < steps.length - 1 && <div style={{ fontSize: 11, color: "#cbd5e1", padding: "0 1px" }}>›</div>}</div>))}</div><div style={{ background: "#0f172a", color: "#86efac", padding: "10px 13px", borderRadius: 6, fontFamily: "monospace", fontSize: 11 }}>{details[s]}</div></div>); }

function Ch6() { const total = PNL_D.reduce((a, d) => a + d.val, 0); return (<div><div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}><div style={{ fontSize: 11, fontWeight: 700, color: "#64748b" }}>Daily P&L Attribution</div><div style={{ fontSize: 13, fontWeight: 800, color: "#16a34a" }}>Net: +${total}K</div></div><ResponsiveContainer width="100%" height={180}><BarChart data={PNL_D} layout="vertical" margin={{ top: 5, right: 30, left: 45, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} /><XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={v => `$${v}K`} /><YAxis type="category" dataKey="name" tick={{ fontSize: 11, fontWeight: 600 }} width={45} /><Tooltip contentStyle={TT} /><ReferenceLine x={0} stroke="#94a3b8" /><Bar dataKey="val" radius={[0, 4, 4, 0]}>{PNL_D.map((d, i) => <Cell key={i} fill={d.val > 0 ? "#16a34a" : "#dc2626"} />)}</Bar></BarChart></ResponsiveContainer></div>); }

function Ch7() { return (<div><ResponsiveContainer width="100%" height={190}><LineChart data={MM_D} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" /><XAxis dataKey="t" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} domain={[99.9, 100.1]} /><Tooltip contentStyle={TT} /><Line type="monotone" dataKey="ask" stroke="#ef4444" dot={false} strokeWidth={2} /><Line type="monotone" dataKey="mid" stroke="#94a3b8" dot={false} strokeWidth={1.5} strokeDasharray="4 4" /><Line type="monotone" dataKey="bid" stroke={C[3]} dot={false} strokeWidth={2} /></LineChart></ResponsiveContainer></div>); }

function Ch8() { return (<div><ResponsiveContainer width="100%" height={190}><LineChart data={CALIB_D} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" /><XAxis dataKey="k" tick={{ fontSize: 10 }} tickFormatter={k => k.toFixed(1)} /><YAxis tick={{ fontSize: 10 }} tickFormatter={v => `${v.toFixed(0)}%`} /><Tooltip contentStyle={TT} /><Line type="monotone" dataKey="iv" stroke={C[8]} strokeWidth={2.5} dot={{ r: 4 }} /></LineChart></ResponsiveContainer></div>); }

function Ch9() { const cum = GAMMA_D.reduce((acc, d, i) => { const prev = i > 0 ? acc[i - 1].cum : 0; acc.push({ ...d, cum: prev + d.pnl }); return acc; }, []); return (<div><ResponsiveContainer width="100%" height={190}><AreaChart data={cum} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" /><XAxis dataKey="day" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} /><Tooltip contentStyle={TT} /><ReferenceLine y={0} stroke="#94a3b8" /><Area type="monotone" dataKey="cum" stroke={C[9]} fill="#fecaca" strokeWidth={2} /></AreaChart></ResponsiveContainer></div>); }

function Ch10() { return (<div><ResponsiveContainer width="100%" height={190}><BarChart data={VAR_D} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" /><XAxis dataKey="day" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} /><Tooltip contentStyle={TT} /><ReferenceLine y={-200} stroke="#dc2626" strokeDasharray="4 4" /><Bar dataKey="pnl">{VAR_D.map((d, i) => <Cell key={i} fill={d.pnl > 0 ? "#86efac" : "#fca5a5"} />)}</Bar></BarChart></ResponsiveContainer></div>); }

function Ch11() { return (<div><ResponsiveContainer width="100%" height={190}><LineChart data={AUTO_D} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" /><XAxis dataKey="t" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} domain={[50, 130]} /><Tooltip contentStyle={TT} /><ReferenceLine y={100} stroke="#16a34a" strokeDasharray="4 4" /><ReferenceLine y={70} stroke="#dc2626" strokeDasharray="4 4" /><Line type="monotone" dataKey="S" stroke={C[11]} dot={false} strokeWidth={2.5} /></LineChart></ResponsiveContainer></div>); }

function Ch12() { return (<div><ResponsiveContainer width="100%" height={190}><BarChart data={LATENCY_D} layout="vertical" margin={{ top: 5, right: 30, left: 80, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} /><XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={v => `${v}ms`} /><YAxis type="category" dataKey="stage" tick={{ fontSize: 10 }} width={80} /><Tooltip contentStyle={TT} /><Bar dataKey="ms" fill={C[12]} radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer></div>); }

function Ch13() { const [view, setView] = useState("speed"); return (<div><div style={{ display: "flex", gap: 6, marginBottom: 10 }}>{[["speed", "Speed"], ["impact", "Impact"]].map(([k, l]) => <button key={k} onClick={() => setView(k)} style={{ padding: "3px 10px", borderRadius: 20, border: `1px solid ${view === k ? C[14] : "#e2e8f0"}`, fontSize: 10, fontWeight: 600, cursor: "pointer", background: view === k ? C[14] : "#fff", color: view === k ? "#fff" : "#94a3b8" }}>{l}</button>)}</div><ResponsiveContainer width="100%" height={190}><BarChart data={CLICK_D} layout="vertical" margin={{ top: 5, right: 30, left: 80, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} /><XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10 }} /><YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={80} /><Tooltip contentStyle={TT} /><Bar dataKey={view} fill={C[14]} radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer></div>); }

const CHARTS = [Ch0, Ch1, Ch2, Ch3, Ch4, Ch5, Ch6, Ch7, Ch8, Ch9, Ch10, Ch11, Ch12, Ch13];

export default function App() {
  const [mod, setMod] = useState(0);
  const [exp, setExp] = useState({});
  const [qa, setQa] = useState({});
  const [done, setDone] = useState(new Set());
  const [msgs, setMsgs] = useState([]);
  const [inp, setInp] = useState("");
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState("learn");
  const [side, setSide] = useState(true);
  const [level, setLevel] = useState("plain");
  const end = useRef(null);
  const m = MODS[mod];
  const qA = qa[mod] || {};
  const Chart = CHARTS[mod];
  const c = m.color;
  const allDone = m.quiz.every((_, i) => qA[i] !== undefined);
  const correct = m.quiz.filter((q, i) => qA[i] === q.ans).length;
  const pct = Math.round((done.size / MODS.length) * 100);
  const currentIntro = level === "adv" ? ADV[mod].intro : m.intro;
  const currentConcepts = level === "adv" ? ADV[mod].concepts : m.concepts;

  useEffect(() => { if (allDone) setDone(p => new Set([...p, mod])); }, [allDone, mod]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);

  const go = i => { setMod(i); setTab("learn"); setMsgs([]); };
  const tog = i => setExp(p => ({ ...p, [`${mod}-${i}`]: !p[`${mod}-${i}`] }));
  const pick = (qi, ai) => { if (qA[qi] !== undefined) return; setQa(p => ({ ...p, [mod]: { ...(p[mod] || {}), [qi]: ai } })); };

  const send = async t => {
    const txt = t || inp.trim();
    if (!txt || loading) return;
    setInp("");
    const next = [...msgs, { role: "user", content: txt }];
    setMsgs(next);
    setLoading(true);
    try {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: `Expert equity vol trader at JPMC. Tutoring dev on EVT. Module ${mod + 1}: "${m.title}". Level: ${level === "adv" ? "Advanced" : "Beginner"}. Be concise.`,
          messages: next
        })
      });
      const d = await r.json();
      setMsgs(p => [...p, { role: "assistant", content: d.content?.find(b => b.type === "text")?.text || "Try again." }]);
    } catch {
      setMsgs(p => [...p, { role: "assistant", content: "Connection error." }]);
    }
    setLoading(false);
  };

  return (
    <div style={{ display: "flex", height: "100vh", background: "#f1f5f9", color: "#0f172a", fontFamily: "'Inter',system-ui,sans-serif", overflow: "hidden" }}>
      <style>{`*{box-sizing:border-box}::-webkit-scrollbar{width:4px}::-webkit-scrollbar-thumb{background:#cbd5e1;border-radius:99px}@keyframes dot{0%,80%,100%{transform:scale(0);opacity:.3}40%{transform:scale(1);opacity:1}}@keyframes up{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}.fu{animation:up .2s ease forwards}.hr:hover{background:#f8fafc}.ha:hover{background:#eff6ff}.hc:hover{border-color:#cbd5e1}.ho:hover{border-color:#94a3b8;background:#f8fafc}.hx:hover{border-color:#a5b4fc;background:#eef2ff;color:#4f46e5}.tp:hover{background:#f1f5f9}input:focus{outline:none;border-color:#a5b4fc}`}</style>

      {side && (
        <div style={{ width: 248, background: "#fff", borderRight: "1px solid #e2e8f0", display: "flex", flexDirection: "column", flexShrink: 0 }}>
          <div style={{ padding: "16px 14px 12px", borderBottom: "1px solid #f1f5f9" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 13 }}>
              <div style={{ width: 33, height: 33, borderRadius: 8, background: "linear-gradient(135deg,#6366f1,#8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>📊</div>
              <div><div style={{ fontSize: 13, fontWeight: 700 }}>EVT Learning Path</div><div style={{ fontSize: 10, color: "#94a3b8" }}>{MODS.length} Modules · JPMC</div></div>
            </div>
            <div style={{ background: "#f8fafc", borderRadius: 8, padding: "9px 11px", border: "1px solid #e2e8f0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}><span style={{ fontSize: 10, color: "#94a3b8", fontWeight: 700 }}>PROGRESS</span><span style={{ fontSize: 12, fontWeight: 800 }}>{pct}%</span></div>
              <div style={{ background: "#e2e8f0", borderRadius: 99, height: 4, overflow: "hidden" }}><div style={{ width: `${pct}%`, height: "100%", background: "linear-gradient(90deg,#6366f1,#818cf8)", borderRadius: 99 }} /></div>
              <div style={{ fontSize: 10, color: "#94a3b8", marginTop: 4 }}>{done.size} of {MODS.length}</div>
            </div>
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: "6px 8px" }}>
            {MODS.map((mx, i) => {
              const a = mod === i, d = done.has(i);
              return (
                <div key={i} className={a ? "ha" : "hr"} onClick={() => go(i)} style={{ padding: "7px 9px", borderRadius: 8, cursor: "pointer", display: "flex", alignItems: "center", gap: 8, marginBottom: 2, background: a ? `${mx.color}0d` : "transparent", border: a ? `1px solid ${mx.color}22` : "1px solid transparent" }}>
                  <div style={{ width: 29, height: 29, borderRadius: 7, background: a ? `${mx.color}18` : "#f1f5f9", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, flexShrink: 0 }}>{d ? <span style={{ color: "#10b981", fontWeight: 700 }}>✓</span> : mx.emoji}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 11, fontWeight: a ? 600 : 400, color: a ? "#0f172a" : "#64748b", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{mx.title}</div>
                    <div style={{ fontSize: 10, color: "#cbd5e1", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{mx.sub}</div>
                  </div>
                  {d && !a && <div style={{ width: 5, height: 5, borderRadius: "50%", background: "#10b981" }} />}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0 }}>
        <div style={{ background: "#fff", borderBottom: "1px solid #e2e8f0", padding: "0 16px", height: 54, display: "flex", alignItems: "center", gap: 9, flexShrink: 0 }}>
          <button onClick={() => setSide(p => !p)} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", fontSize: 16 }}>☰</button>
          <div style={{ width: 1, height: 20, background: "#e2e8f0" }} />
          <div style={{ width: 30, height: 30, borderRadius: 7, background: `${c}12`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15 }}>{m.emoji}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{m.title}</div>
            <div style={{ fontSize: 10, color: "#94a3b8", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Module {mod + 1}/{MODS.length} · {m.sub}</div>
          </div>
          <div style={{ display: "flex", background: "#f1f5f9", borderRadius: 9, padding: 3, gap: 2, flexShrink: 0 }}>
            {[["learn", "📚", "Learn"], ["quiz", "✏️", "Quiz"], ["desk", "🏢", "Desk"], ["tutor", "✦", "Tutor"]].map(([t, ic, lb]) => (
              <button key={t} className="tp" onClick={() => setTab(t)} style={{ padding: "4px 10px", borderRadius: 7, border: "none", cursor: "pointer", fontSize: 11, fontWeight: 600, background: tab === t ? "#fff" : "transparent", color: tab === t ? "#0f172a" : "#94a3b8", display: "flex", alignItems: "center", gap: 3 }}>
                {ic} {lb}{t === "quiz" && allDone && <span style={{ fontSize: 8, background: "#10b981", color: "#fff", borderRadius: 99, padding: "1px 4px" }}>✓</span>}
              </button>
            ))}
          </div>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: "18px" }}>
          <div style={{ maxWidth: 756, margin: "0 auto" }}>

            {tab === "learn" && (
              <div className="fu">
                <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 10 }}>
                  <div style={{ display: "flex", background: "#fff", border: "1px solid #e2e8f0", borderRadius: 20, padding: 3 }}>
                    {[["plain", "🌱 Beginner"], ["adv", "🎓 Advanced"]].map(([k, l]) => (
                      <button key={k} onClick={() => setLevel(k)} style={{ padding: "4px 13px", borderRadius: 18, border: "none", cursor: "pointer", fontSize: 11, fontWeight: 600, background: level === k ? c : "transparent", color: level === k ? "#fff" : "#94a3b8" }}>{l}</button>
                    ))}
                  </div>
                </div>

                <div style={{ background: `linear-gradient(135deg,${c}09,${c}03)`, border: `1px solid ${c}1c`, borderRadius: 13, padding: "16px 18px", marginBottom: 18 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: c, textTransform: "uppercase", letterSpacing: ".1em", marginBottom: 4 }}>Module {mod + 1} — {level === "adv" ? "Advanced" : "Plain English"}</div>
                  <p style={{ margin: 0, color: "#475569", lineHeight: 1.75, fontSize: 13 }}>{currentIntro}</p>
                </div>

                <div style={{ fontSize: 10, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: ".1em", marginBottom: 8 }}>Core Concepts</div>
                {currentConcepts.map((con, i) => {
                  const o = exp[`${mod}-${i}`];
                  return (
                    <div key={i} className="hc" onClick={() => tog(i)} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 9, marginBottom: 6, cursor: "pointer", overflow: "hidden" }}>
                      <div style={{ padding: "11px 14px", display: "flex", alignItems: "center", gap: 9 }}>
                        <div style={{ width: 3, height: 15, borderRadius: 99, background: o ? c : "#e2e8f0" }} />
                        <span style={{ fontSize: 14 }}>{con.icon}</span>
                        <div style={{ fontSize: 13, fontWeight: 600, color: o ? "#0f172a" : "#475569", flex: 1 }}>{con.title}</div>
                        <div style={{ color: "#cbd5e1", fontSize: 9, transform: o ? "rotate(90deg)" : "none", transition: "transform .2s" }}>▶</div>
                      </div>
                      {o && <div style={{ padding: "0 14px 12px 26px", fontSize: 13, color: "#64748b", lineHeight: 1.78, borderTop: "1px solid #f8fafc" }}><div style={{ paddingTop: 10 }}>{con.simple}</div></div>}
                    </div>
                  );
                })}

                <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 11, padding: "14px 16px", marginTop: 18, marginBottom: 18 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: c, textTransform: "uppercase", letterSpacing: ".1em", marginBottom: 13 }}>📊 Interactive Chart</div>
                  {Chart && <Chart />}
                </div>

                {m.formula && (
                  <div style={{ background: "#0f172a", borderRadius: 10, padding: "14px 16px", marginBottom: 16 }}>
                    <div style={{ fontSize: 10, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: ".1em", marginBottom: 9 }}>📐 Formulas</div>
                    <pre style={{ margin: 0, fontFamily: "monospace", fontSize: 11, color: "#86efac", whiteSpace: "pre-wrap", lineHeight: 1.7 }}>{m.formula}</pre>
                  </div>
                )}

                {m.code && (
                  <div style={{ background: "#1e293b", borderRadius: 10, padding: "14px 16px", marginBottom: 16 }}>
                    <div style={{ fontSize: 10, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: ".1em", marginBottom: 9 }}>💻 Code Example</div>
                    <pre style={{ margin: 0, fontFamily: "monospace", fontSize: 11, color: "#cbd5e1", whiteSpace: "pre-wrap", lineHeight: 1.7 }}>{m.code}</pre>
                  </div>
                )}

                {m.pitfalls && (
                  <div style={{ marginBottom: 18 }}>
                    <div style={{ fontSize: 10, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: ".1em", marginBottom: 8 }}>⚠️ Common Pitfalls</div>
                    {m.pitfalls.map((p, i) => (
                      <div key={i} style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 9, padding: "10px 13px", marginBottom: 6 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: "#991b1b", marginBottom: 3 }}>{p.t}</div>
                        <div style={{ fontSize: 11, color: "#7f1d1d", lineHeight: 1.6 }}>{p.d}</div>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ fontSize: 10, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: ".1em", marginBottom: 7 }}>Key Terms</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: 18 }}>
                  {m.terms.map((tm, i) => (
                    <div key={i} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, padding: "8px 12px" }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: c, marginBottom: 2 }}>{tm.t}</div>
                      <div style={{ fontSize: 10, color: "#94a3b8", lineHeight: 1.5 }}>{tm.d}</div>
                    </div>
                  ))}
                </div>

                <div style={{ background: "#f5f3ff", border: "1px solid #ddd6fe", borderRadius: 10, padding: "12px 15px", marginBottom: 16 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 5 }}><span>🔗</span><div style={{ fontSize: 10, fontWeight: 700, color: "#7c3aed", textTransform: "uppercase" }}>Your EVT Connection</div></div>
                  <div style={{ fontSize: 12, color: "#5b21b6", lineHeight: 1.75 }}>{m.evt}</div>
                </div>

                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={() => setTab("quiz")} style={{ flex: 1, padding: "9px", borderRadius: 8, border: "1px solid #e2e8f0", background: "#fff", color: "#475569", cursor: "pointer", fontSize: 12, fontWeight: 600 }}>✏️ Quiz</button>
                  <button onClick={() => setTab("desk")} style={{ flex: 1, padding: "9px", borderRadius: 8, border: "1px solid #e2e8f0", background: "#fff", color: "#475569", cursor: "pointer", fontSize: 12, fontWeight: 600 }}>🏢 Real Desk</button>
                  <button onClick={() => setTab("tutor")} style={{ flex: 1.4, padding: "9px", borderRadius: 8, border: "none", background: "linear-gradient(135deg,#6366f1,#8b5cf6)", color: "#fff", cursor: "pointer", fontSize: 12, fontWeight: 700 }}>✦ AI Tutor</button>
                </div>
              </div>
            )}

            {tab === "quiz" && (
              <div className="fu">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                  <div><div style={{ fontSize: 14, fontWeight: 700 }}>Knowledge Check</div><div style={{ fontSize: 11, color: "#94a3b8" }}>{m.quiz.length} questions</div></div>
                  {allDone && <div style={{ background: correct === m.quiz.length ? "#f0fdf4" : "#fffbeb", border: `1px solid ${correct === m.quiz.length ? "#bbf7d0" : "#fde68a"}`, borderRadius: 8, padding: "6px 14px", textAlign: "center" }}>
                    <div style={{ fontSize: 18, fontWeight: 800, color: correct === m.quiz.length ? "#16a34a" : "#d97706" }}>{correct}/{m.quiz.length}</div>
                  </div>}
                </div>
                {m.quiz.map((q, qi) => {
                  const sel = qA[qi], ans = sel !== undefined;
                  return (
                    <div key={qi} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 10, padding: "14px 16px", marginBottom: 10 }}>
                      <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                        <div style={{ width: 21, height: 21, borderRadius: 5, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700, background: ans ? (qA[qi] === q.ans ? "#f0fdf4" : "#fef2f2") : `${c}0f`, border: `1.5px solid ${ans ? (qA[qi] === q.ans ? "#86efac" : "#fca5a5") : `${c}30`}`, color: ans ? (qA[qi] === q.ans ? "#16a34a" : "#dc2626") : c }}>{qi + 1}</div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: "#1e293b", lineHeight: 1.5 }}>{q.q}</div>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5 }}>
                        {q.opts.map((opt, oi) => {
                          let bg = "#f8fafc", bc = "#e2e8f0", col = "#475569", fw = 400;
                          if (ans) { if (oi === q.ans) { bg = "#f0fdf4"; bc = "#86efac"; col = "#15803d"; fw = 600; } else if (oi === sel) { bg = "#fef2f2"; bc = "#fca5a5"; col = "#dc2626"; fw = 600; } }
                          return (
                            <div key={oi} className={!ans ? "ho" : ""} onClick={() => pick(qi, oi)} style={{ padding: "7px 10px", borderRadius: 7, cursor: ans ? "default" : "pointer", background: bg, border: `1px solid ${bc}`, color: col, fontSize: 12, fontWeight: fw, display: "flex", alignItems: "center", gap: 6 }}>
                              <span style={{ fontSize: 9, fontWeight: 700, color: "#cbd5e1" }}>{String.fromCharCode(65 + oi)}</span>{opt}
                            </div>
                          );
                        })}
                      </div>
                      {ans && <div style={{ marginTop: 8, padding: "8px 12px", background: "#f8fafc", borderRadius: 7, fontSize: 12, color: "#64748b", lineHeight: 1.65, borderLeft: `3px solid ${qA[qi] === q.ans ? "#10b981" : "#ef4444"}` }}>💡 {q.exp}</div>}
                    </div>
                  );
                })}
                {allDone && mod < MODS.length - 1 && <button onClick={() => go(mod + 1)} style={{ width: "100%", padding: "11px", borderRadius: 9, border: "none", background: "linear-gradient(135deg,#6366f1,#8b5cf6)", color: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 700, marginTop: 12 }}>Next Module: {MODS[mod + 1].title} →</button>}
              </div>
            )}

            {tab === "desk" && (
              <div className="fu">
                <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>Day on the Desk</div>
                <div style={{ fontSize: 11, color: "#94a3b8", marginBottom: 16 }}>Typical workflow · 14 key moments</div>

                <div style={{ position: "relative", marginBottom: 24 }}>
                  <div style={{ position: "absolute", left: 22, top: 8, bottom: 8, width: 2, background: "#e2e8f0" }} />
                  {TIMELINE.map((t, i) => (
                    <div key={i} style={{ display: "flex", gap: 12, marginBottom: 10, position: "relative" }}>
                      <div style={{ width: 46, height: 46, borderRadius: "50%", background: `${t.color}15`, border: `2px solid ${t.color}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0, zIndex: 1 }}>{t.icon}</div>
                      <div style={{ flex: 1, background: "#fff", border: "1px solid #e2e8f0", borderRadius: 9, padding: "9px 13px" }}>
                        <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 3 }}>
                          <span style={{ fontSize: 11, fontWeight: 800, color: t.color }}>{t.time}</span>
                          <span style={{ fontSize: 12, fontWeight: 700 }}>{t.label}</span>
                        </div>
                        <div style={{ fontSize: 11, color: "#64748b", lineHeight: 1.5 }}>{t.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{ fontSize: 10, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: ".1em", marginBottom: 8 }}>Real Scenarios for {m.title}</div>
                {m.scenarios.map((s, i) => (
                  <div key={i} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 10, padding: "13px 15px", marginBottom: 9 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 7 }}>
                      <span style={{ fontSize: 9, fontWeight: 700, color: "#fff", background: c, padding: "2px 8px", borderRadius: 99, textTransform: "uppercase", letterSpacing: ".05em" }}>{s.tag}</span>
                      <div style={{ fontSize: 13, fontWeight: 700 }}>{s.title}</div>
                    </div>
                    <div style={{ fontSize: 12, color: "#475569", lineHeight: 1.65, marginBottom: 7 }}>{s.story}</div>
                    <div style={{ background: "#f8fafc", borderRadius: 7, padding: "8px 11px", borderLeft: `3px solid ${c}` }}>
                      <div style={{ fontSize: 9, fontWeight: 700, color: c, textTransform: "uppercase", letterSpacing: ".1em", marginBottom: 3 }}>Dev Angle</div>
                      <div style={{ fontSize: 11, color: "#475569", lineHeight: 1.6 }}>{s.dev}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {tab === "tutor" && (
              <div className="fu" style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 130px)" }}>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>✦ AI Tutor</div>
                  <div style={{ fontSize: 11, color: "#94a3b8" }}>Powered by Claude · Context: Module {mod + 1}, {level === "adv" ? "Advanced" : "Beginner"}</div>
                </div>

                <div style={{ flex: 1, overflowY: "auto", background: "#fff", border: "1px solid #e2e8f0", borderRadius: 11, padding: 14, marginBottom: 10 }}>
                  {msgs.length === 0 ? (
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 14 }}>
                      <div style={{ width: 52, height: 52, borderRadius: "50%", background: "linear-gradient(135deg,#6366f1,#8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>✦</div>
                      <div style={{ textAlign: "center" }}>
                        <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 3 }}>Ask anything about {m.title}</div>
                        <div style={{ fontSize: 11, color: "#94a3b8" }}>Quick prompts to get started:</div>
                      </div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "center", maxWidth: 420 }}>
                        {CHIPS.map((ch, i) => (
                          <button key={i} className="hx" onClick={() => send(ch)} style={{ padding: "7px 12px", borderRadius: 20, border: "1px solid #e2e8f0", background: "#fff", fontSize: 11, color: "#64748b", cursor: "pointer", fontWeight: 500 }}>{ch}</button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <>
                      {msgs.map((msg, i) => (
                        <div key={i} style={{ display: "flex", gap: 8, marginBottom: 12, flexDirection: msg.role === "user" ? "row-reverse" : "row" }}>
                          <div style={{ width: 28, height: 28, borderRadius: "50%", background: msg.role === "user" ? "linear-gradient(135deg,#6366f1,#8b5cf6)" : `${c}20`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, flexShrink: 0, color: msg.role === "user" ? "#fff" : c, fontWeight: 700 }}>{msg.role === "user" ? "You" : "✦"}</div>
                          <div style={{ maxWidth: "78%", padding: "9px 13px", borderRadius: 11, background: msg.role === "user" ? "linear-gradient(135deg,#6366f1,#8b5cf6)" : "#f8fafc", color: msg.role === "user" ? "#fff" : "#1e293b", fontSize: 12, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{msg.content}</div>
                        </div>
                      ))}
                      {loading && (
                        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                          <div style={{ width: 28, height: 28, borderRadius: "50%", background: `${c}20`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, color: c, fontWeight: 700 }}>✦</div>
                          <div style={{ padding: "11px 13px", borderRadius: 11, background: "#f8fafc", display: "flex", gap: 3 }}>
                            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#94a3b8", animation: "dot 1.4s infinite" }} />
                            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#94a3b8", animation: "dot 1.4s infinite .2s" }} />
                            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#94a3b8", animation: "dot 1.4s infinite .4s" }} />
                          </div>
                        </div>
                      )}
                      <div ref={end} />
                    </>
                  )}
                </div>

                <div style={{ display: "flex", gap: 7 }}>
                  <input value={inp} onChange={e => setInp(e.target.value)} onKeyDown={e => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), send())} placeholder={`Ask about ${m.title}...`} style={{ flex: 1, padding: "10px 14px", border: "1px solid #e2e8f0", borderRadius: 9, fontSize: 12, background: "#fff", color: "#0f172a" }} disabled={loading} />
                  <button onClick={() => send()} disabled={loading || !inp.trim()} style={{ padding: "0 18px", borderRadius: 9, border: "none", background: loading || !inp.trim() ? "#e2e8f0" : "linear-gradient(135deg,#6366f1,#8b5cf6)", color: loading || !inp.trim() ? "#94a3b8" : "#fff", cursor: loading || !inp.trim() ? "not-allowed" : "pointer", fontSize: 13, fontWeight: 700 }}>➤</button>
                </div>
              </div>
            )}

          </div>
        </div>

        <div style={{ background: "#fff", borderTop: "1px solid #e2e8f0", padding: "8px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
          <button onClick={() => go(Math.max(0, mod - 1))} disabled={mod === 0} style={{ background: mod === 0 ? "#f8fafc" : "#fff", border: "1px solid #e2e8f0", color: mod === 0 ? "#cbd5e1" : "#475569", padding: "6px 14px", borderRadius: 7, cursor: mod === 0 ? "not-allowed" : "pointer", fontSize: 12, fontWeight: 600 }}>← Prev</button>
          <div style={{ display: "flex", gap: 5, alignItems: "center", flexWrap: "wrap", justifyContent: "center", maxWidth: 400 }}>
            {MODS.map((mx, i) => (
              <div key={i} onClick={() => go(i)} style={{ width: mod === i ? 18 : 6, height: 6, borderRadius: 99, background: mod === i ? mx.color : done.has(i) ? "#10b981" : "#e2e8f0", cursor: "pointer", transition: "all .3s", flexShrink: 0 }} />
            ))}
          </div>
          <button onClick={() => go(Math.min(MODS.length - 1, mod + 1))} disabled={mod === MODS.length - 1} style={{ background: mod === MODS.length - 1 ? "#f8fafc" : "linear-gradient(135deg,#6366f1,#8b5cf6)", border: mod === MODS.length - 1 ? "1px solid #e2e8f0" : "none", color: mod === MODS.length - 1 ? "#cbd5e1" : "#fff", padding: "6px 14px", borderRadius: 7, cursor: mod === MODS.length - 1 ? "not-allowed" : "pointer", fontSize: 12, fontWeight: 700 }}>Next →</button>
        </div>
      </div>
    </div>
  );
}
