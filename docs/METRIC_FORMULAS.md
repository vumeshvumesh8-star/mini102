# ClarionBI — 25 Business Metric Formulas & Calculation Policy

All 25 KPIs are computed deterministically in TypeScript (`src/analytics/calculators/` and `src/analytics/metricCatalog.ts`).
ClarionBI enforces a strict **Zero Fabrication Policy**:
- Every metric explicitly lists required input fields (`requiredFields`).
- If any required input is missing (`null`), or if a denominator equals `0` (or `<= 0` for unit contribution margin in Break-Even Point), the calculator returns `status: 'unavailable'` and displays **`N/A`** along with the exact missing input names.
- All values are classified as **`actual`** (directly computed from historical records) or **`estimate`** (depends on configurable assumptions such as CLV lifespan or linear break-even cost separation).

---

## 1. Financial Performance (#1–#5)

| # | Metric | Formula | Required Inputs | Unit | Type |
|---|---|---|---|---|---|
| 1 | **Revenue** | `SUM(Revenue)` | `revenue` | Currency | Actual |
| 2 | **Cost of Goods Sold (COGS)** | `SUM(COGS)` | `cogs` | Currency | Actual |
| 3 | **Gross Profit** | `Revenue - COGS` | `revenue`, `cogs` | Currency | Actual |
| 4 | **EBITDA** | `EBIT + Depreciation + Amortization` | `ebit`, `depreciation`, `amortization` | Currency | Actual |
| 5 | **Net Profit** | `EBIT - Interest Expense - Tax Expense (or reported Net Income)` | `netIncome` (or derived from `ebit`, `interestExpense`, `taxExpense`) | Currency | Actual |

> **Caveat (#4 EBITDA):** EBITDA measures operating profitability before financing, taxes, and non-cash D&A charges; it is **not** operating cash flow and excludes capex and working capital changes.

---

## 2. Profitability (#6–#10)

| # | Metric | Formula | Required Inputs | Unit | Type |
|---|---|---|---|---|---|
| 6 | **Gross Profit Margin** | `(Gross Profit / Revenue) * 100` | `revenue`, `cogs` | Percent | Actual |
| 7 | **EBITDA Margin** | `(EBITDA / Revenue) * 100` | `revenue`, `ebit`, `depreciation`, `amortization` | Percent | Actual |
| 8 | **Operating Profit Margin** | `(EBIT / Revenue) * 100` | `ebit`, `revenue` | Percent | Actual |
| 9 | **Net Profit Margin** | `(Net Profit / Revenue) * 100` | `netIncome`, `revenue` | Percent | Actual |
| 10 | **Return on Investment (ROI)** | `((Investment Gain - Investment Cost) / Investment Cost) * 100` | `investmentGain`, `investmentCost` | Percent | Actual |

---

## 3. Liquidity & Financial Health (#11–#15)

| # | Metric | Formula | Required Inputs | Unit | Type |
|---|---|---|---|---|---|
| 11 | **Current Ratio** | `Current Assets / Current Liabilities` | `currentAssets`, `currentLiabilities` | Ratio (`x`) | Actual |
| 12 | **Quick Ratio** | `(Cash + Accounts Receivable + Short-Term Investments) / Current Liabilities` | `cashAndEquivalents`, `accountsReceivable`, `shortTermInvestments`, `currentLiabilities` | Ratio (`x`) | Actual |
| 13 | **Working Capital** | `Current Assets - Current Liabilities` | `currentAssets`, `currentLiabilities` | Currency | Actual |
| 14 | **Debt-to-Equity Ratio** | `Total Debt / Total Equity` | `totalDebt`, `closingTotalEquityPoint` | Ratio (`x`) | Actual |
| 15 | **Interest Coverage Ratio** | `EBIT / Interest Expense` | `ebit`, `interestExpense` | Ratio (`x`) | Actual |

---

## 4. Operational & Sales (#16–#20)

| # | Metric | Formula | Required Inputs | Unit | Type |
|---|---|---|---|---|---|
| 16 | **Sales Growth Rate** | `((Current Period Sales - Previous Period Sales) / Previous Period Sales) * 100` | `revenue`, `previousPeriodRevenue` | Percent | Actual |
| 17 | **Average Order Value (AOV)** | `Total Revenue / Number of Orders` | `revenue`, `totalOrders` | Currency | Actual |
| 18 | **Inventory Turnover** | `COGS / ((Opening Inventory + Closing Inventory) / 2)` | `cogs`, `openingInventory`, `closingInventory` | Ratio (`x`) | Actual |
| 19 | **Customer Retention Rate** | `((Customers at End - New Customers Acquired) / Customers at Start) * 100` | `customersAtStart`, `customersAtEnd`, `newCustomersAcquired` | Percent | Actual |
| 20 | **Customer Lifetime Value (CLV)** | `Average Purchase Value * Purchase Frequency/Yr * Customer Lifespan (Yrs) * (Margin Weight % / 100)` | `averagePurchaseValue`, `purchaseFrequencyPerYear` | Currency | Estimate |

---

## 5. Advanced Business Analytics (#21–#25)

| # | Metric | Formula | Required Inputs | Unit | Type |
|---|---|---|---|---|---|
| 21 | **Break-Even Point** | `Fixed Costs / (Selling Price per Unit - Variable Cost per Unit)` | `fixedCosts`, `sellingPricePerUnit`, `variableCostPerUnit` | Units | Estimate |
| 22 | **Cash Conversion Cycle** | `DIO + DSO - DPO` | `openingInventory`, `closingInventory`, `cogs`, `accountsReceivable`, `revenue`, `accountsPayable`, `periodDays` | Days | Actual |
| 23 | **Return on Assets (ROA)** | `(Net Income / ((Opening Total Assets + Closing Total Assets) / 2)) * 100` | `netIncome`, `openingTotalAssets`, `closingTotalAssets` | Percent | Actual |
| 24 | **Return on Equity (ROE)** | `(Net Income / ((Opening Total Equity + Closing Total Equity) / 2)) * 100` | `netIncome`, `openingTotalEquity`, `closingTotalEquity` | Percent | Actual |
| 25 | **Asset Turnover Ratio** | `Revenue / ((Opening Total Assets + Closing Total Assets) / 2)` | `revenue`, `openingTotalAssets`, `closingTotalAssets` | Ratio (`x`) | Actual |
