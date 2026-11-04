# WILD Hub

The team app for WILD Productions. It covers leads, events, budgets, calendar, clients, stock, vendors, money, team, run sheets and the rate card.
All data lives in the Google Sheet "wild", one tab per section. You can also view and edit the data directly in the sheet.

## Setup
1. In Apps Script, replace Code.gs with this folder's `Code.gs` and change `HUB_PIN`. Save, then go to
   Deploy > Manage deployments > Edit > Version: **New version** > Deploy. The /exec link stays the same.
2. In `index.html`, paste that /exec link into `CONFIG.api`.
3. Create a new GitHub repo `wild-hub`, upload `index.html` and `README.md` to it, then import the repo in Vercel (Framework preset: Other).

## Editing in the sheet
- Events > Budget lines: one service per line, written as `Hall = 15000`. Optional extras: `Rose = 750 | qty 300 | cost 500 | vendor Flora`
- Events > Needs: one item per line, written as `Roses x 300`
- Don't rename the header row, and keep the ID column as it is.
