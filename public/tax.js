// Shared by the server and the browser. Review RATES against the current Finance Act before teaching from it.
// Each slab: [income above, fixed tax, rate on the excess]
export const RATES = {
  year: 2026,
  salaried: [[0,0,0],[600000,0,.01],[1200000,6000,.11],[2200000,116000,.23],[3200000,346000,.30],[4100000,616000,.35]],
  other: [[0,0,0],[600000,0,.15],[1200000,90000,.20],[1600000,170000,.30],[3200000,650000,.40],[5600000,1610000,.45]],
  surchargeAbove: 10000000, surchargeSalaried: .09, surchargeOther: .10,
  salariedShare: .75, repairShare: .2
};
export const FIELDS = ['salary','allowances','exempt','rent','rentCosts','sales','purchases','expenses','zakat','withheld','advance','openingWealth','closingWealth','otherInflows','householdCosts','gifts'];
export const num = v => { const n = Number(String(v ?? '').replace(/,/g,'')); return Number.isFinite(n) && n > 0 ? Math.min(n, 1e13) : 0; };
export function slabTax(income, slabs) {
  const s = slabs.findLast(x => income > x[0]) ?? slabs[0];
  return s[1] + (income - s[0]) * s[2];
}
export function computeReturn(input) {
  const f = Object.fromEntries(FIELDS.map(k => [k, num(input[k])]));
  const salary = Math.max(0, f.salary + f.allowances - f.exempt);
  const repair = f.rent * RATES.repairShare;
  const property = Math.max(0, f.rent - repair - f.rentCosts);
  const businessResult = f.sales - f.purchases - f.expenses;
  const business = Math.max(0, businessResult); // a practice loss is shown but not set off
  const total = salary + property + business;
  const taxable = Math.max(0, total - f.zakat);
  const salaried = taxable > 0 && salary / taxable > RATES.salariedShare;
  const base = slabTax(taxable, salaried ? RATES.salaried : RATES.other);
  const surcharge = taxable > RATES.surchargeAbove ? base * (salaried ? RATES.surchargeSalaried : RATES.surchargeOther) : 0;
  const tax = Math.round(base + surcharge);
  const paid = f.withheld + f.advance;
  const inflows = salary + f.exempt + f.rent - f.rentCosts + businessResult + f.otherInflows;
  const outflows = f.householdCosts + f.gifts + f.zakat + paid;
  const unreconciled = Math.round((f.closingWealth - f.openingWealth) - (inflows - outflows));
  return { salary, repair, property, businessResult, business, total, taxable, salaried, surcharge: Math.round(surcharge), tax, paid, balance: tax - paid, unreconciled };
}
export const invoiceTax = (value, rate) => Math.round(num(value) * num(rate)) / 100;
