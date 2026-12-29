import test from 'node:test';
import assert from 'node:assert/strict';
import { computeReturn, slabTax, RATES, invoiceTax } from '../public/tax.js';
test('slabs join without jumps', () => {
  for (const s of [RATES.salaried, RATES.other]) for (let i = 1; i < s.length; i++)
    assert.ok(Math.abs(s[i-1][1] + (s[i][0]-s[i-1][0])*s[i-1][2] - s[i][1]) < .01);
});
test('salary return', () => { const r = computeReturn({ salary: '1,800,000', withheld: 50000 }); assert.equal(r.tax, 72000); assert.equal(r.balance, 22000); assert.ok(r.salaried); });
test('rent gets one-fifth repair allowance', () => assert.equal(computeReturn({ rent: 1000000 }).property, 800000));
test('wealth reconciles', () => assert.equal(computeReturn({ salary: 1000000, householdCosts: 600000, openingWealth: 100000, closingWealth: 500000 }).unreconciled, 0));
test('business loss is not taxed', () => assert.equal(computeReturn({ sales: 100, purchases: 500 }).tax, 0));
test('zero slab and invoice tax', () => { assert.equal(slabTax(600000, RATES.other), 0); assert.equal(invoiceTax(1000, 18), 180); });
