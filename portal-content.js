// Practice cases, news and help shown on the portal. Edit freely.
export const CASES = [
  { title: 'Salaried teacher', level: 'Easy', story: 'Sana earns a salary, had some tax deducted by her school and saved part of her income. Check that her wealth statement ties.', data: { salary: 1500000, allowances: 180000, withheld: 58800, openingWealth: 900000, closingWealth: 1321200, householdCosts: 1200000 } },
  { title: 'Salary and a rented flat', level: 'Medium', story: 'Bilal has a job and rents out a flat. His household spending is missing. Work out the figure that closes the wealth gap.', data: { salary: 2400000, rent: 600000, rentCosts: 40000, withheld: 162000, openingWealth: 5000000, closingWealth: 5900000 } },
  { title: 'Small shop', level: 'Hard', story: 'Hina runs a shop and paid advance tax. Her closing assets are blank. Find them, then see whether she owes more tax.', data: { sales: 9500000, purchases: 6800000, expenses: 900000, advance: 150000, openingWealth: 2500000, householdCosts: 1100000 } }
];
export const NEWS = [
  ['New portal layout', 'Verifications, e-Payments, Tax Asaan and Maloomat now open from the home page.'],
  ['Practice cases', 'Three ready-made taxpayers you can load into the return.'],
  ['Payments by type', 'Pick a tax from the side menu, then raise the challan.'],
  ['More to verify', 'Check a challan, a submitted return or one of your own invoices.']
];
export const HELP = [
  ['Is anything sent to FBR?', 'No. Everything stays in this practice portal.'],
  ['Why can’t I submit my return?', 'It needs some income, and the wealth statement gap must be zero.'],
  ['Can I change a submitted return?', 'Yes. Open it and choose to reopen it.'],
  ['Why did my CSV import fail?', 'The message names the first row with a problem. Fix that row and import again. Nothing was added from the failed file.'],
  ['I forgot my password', 'Choose “Forgot your password?” on the login form, then message PTCA for your one-time link.']
];
