# ClarionBI — Application User Manual

Welcome to **ClarionBI**, an Explainable Business Intelligence and Decision Support System designed for small businesses.

---

## 1. Signing In & Setting Up Your Workspace
1. Open `/login` and sign in with your registered email and password (or click **Create an Account** on `/register` to set up your business).
2. Forgot your password? Click **Forgot password?** (`/forgot-password`) to receive a secure password recovery link that directs to `/reset-password`.
3. Visit **Settings & Security** (`/settings`) to configure:
   - Your **Full Name** (`User Profile`)
   - **Business Name**, **Industry**, **Reporting Currency** (`USD`, `INR`, `EUR`, `GBP`), **Financial Year Start Month**, and **Date Display Format**
   - **Metric Precision**, compact currency notation, formula visibility, and notification alert preferences

---

## 2. Uploading & Managing Business CSV Data (`/data-upload`)
1. Select one of the **7 supported dataset categories** (e.g., *Sales Transactions*, *Income Statements*, *Balance Sheets*, *Cash Flow Statements*, *Customers*, *Products*, *Inventory Records*) or download a CSV template.
2. Drag-and-drop or browse for a `.csv` file (up to `10 MB` and `50,000` rows).
3. Review auto-suggested column mappings and click **Validate Rows** to inspect any missing fields, invalid dates, invalid numbers, or duplicate entries.
4. Click **Confirm & Import** (existing datasets prompt cleanly for New Dataset vs. Append vs. Confirmed Overwrite).
5. Use the **Uploaded Datasets** table to inspect individual records, rename, re-import, or delete datasets.

---

## 3. Exploring Your Executive Dashboard & 25 Metrics (`/dashboard`, `/analytics`, `/calculations`)
- **Top Navigation Bar:** Switch active datasets (or combine all uploaded datasets), filter periods (`All Time`, `Last 30 Days`, `Last 90 Days`, `Last 6 Months`, `Year to Date`, or `Custom Range`), or toggle **Demo Mode** to explore sample data separately from your business records.
- **Dashboard:** View 25 KPI cards organized into 5 tabs (`Financial Performance`, `Profitability`, `Liquidity & Financial Health`, `Operational & Sales`, `Advanced Analytics`), 8 interactive charts, Category/Product/Search filters, Period Comparison, and sortable Recent Activity.
- **Explainability:** Click any KPI card to inspect its exact formula, input values, calculation period, caveats, or missing fields (if `N/A`). Visit `/calculations` anytime for full formula documentation.

---

## 4. Performance Monitoring (`/performance`)
- Automatically compares current vs. prior periods and flags statistical anomalies using **Moving Averages**, **Percentage Change**, **Z-Score**, and **Interquartile Range (IQR)**.
- Adjust sensitivity thresholds (Z-score, IQR multiplier, revenue/margin thresholds) and inspect product watchlists with supporting evidence.

---

## 5. Predictive Analytics & Forecasting (`/forecasting`)
- Select forecast targets (Revenue, Sales Units, Gross/Net Profit, or Product-level Sales) and horizon (`1–6` months).
- Inspect accuracy benchmarks (**MAE** and **RMSE**) comparing baseline models against OLS Linear Trend and Holt's Exponential Smoothing, along with 95% prediction intervals and data limitations.
- Forecasts require at least 4 historical months and are labeled strictly as statistical estimates.

---

## 6. What-If Scenario Simulator (`/what-if`)
- Adjust Selling Price, Sales Volume, COGS, Operating Expenses, Marketing Spend, and Inventory assumptions using sliders or exact percentage inputs.
- Review projected Revenue, Gross Profit, EBIT, EBITDA, Margins, and Break-Even point without modifying original uploaded data.
- Save scenarios, compare multiple scenarios side-by-side, rename/delete scenarios, and export scenario comparisons.

---

## 7. Explainable AI Business Assistant (`/ai-assistant`)
- Select a dataset context, click a suggested question or type your own business question, and review structured answers with verified numerical evidence, calculation reasoning, clarifying prompts, and 6-part recommendations.
- Requires server-side configuration (`LLM_API_KEY` secret on Supabase Edge Function `ai-assistant`). If unconfigured, the assistant displays a transparent setup notice rather than fabricating answers.

---

## 8. Business Reports & Exports (`/reports`)
- Choose from **9 structured report types** (*Business Performance*, *Financial Analysis*, *Profitability*, *Sales Analysis*, *Inventory*, *Customer Analysis*, *Forecast*, *What-If Scenario*, *AI Business Insights*), select your dataset and date range, preview charts/tables/KPIs/insights, and export to **PDF**, **CSV**, or **Excel (`.xls`)**.
