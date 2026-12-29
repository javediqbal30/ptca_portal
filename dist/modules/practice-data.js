// Made-up register used by the verification and Maloomat screens. Nobody here is real.
export const TAXPAYERS = [
  { reg: 'PTCA-1001', name: 'Sample Traders', type: 'Business', city: 'Karachi', income: 'Active', sales: 'Active', ajk: 'Not listed', blacklisted: false, dnfbp: 'Not required' },
  { reg: 'PTCA-1002', name: 'Demo Textiles', type: 'Company', city: 'Faisalabad', income: 'Active', sales: 'Suspended', ajk: 'Not listed', blacklisted: true, dnfbp: 'Not required' },
  { reg: 'PTCA-1003', name: 'Example Estate Agency', type: 'Business', city: 'Lahore', income: 'Active', sales: 'Not registered', ajk: 'Not listed', blacklisted: false, dnfbp: 'Registered' },
  { reg: 'PTCA-1004', name: 'Practice Valley Stores', type: 'Business', city: 'Muzaffarabad', income: 'Inactive', sales: 'Active', ajk: 'Active', blacklisted: false, dnfbp: 'Not required' },
  { reg: 'PTCA-1005', name: 'Test Jewellers', type: 'Business', city: 'Multan', income: 'Inactive', sales: 'Active', ajk: 'Not listed', blacklisted: false, dnfbp: 'Pending' }
];
export const EXEMPTIONS = [{ no: 'EX-2026-001', to: 'Sample Traders', about: 'Reduced withholding on supplies', until: '2027-06-30' }];
export const NOTICES = [{ no: 'NT-2026-001', to: 'Demo Textiles', about: 'Notice to file a missing return', date: '2026-11-10' }, { no: 'NT-2026-002', to: 'Test Jewellers', about: 'Request for sales records', date: '2026-12-01' }];
export const MALOOMAT = {
  properties: ['Properties', ['Property', 'City', 'Bought', 'Value'], [['Flat, 900 sq ft', 'Karachi', '2024-03-12', '9,500,000'], ['Plot, 5 marla', 'Lahore', '2025-08-20', '4,200,000']]],
  vehicles: ['Vehicles', ['Vehicle', 'Registered', 'Engine', 'Value'], [['Hatchback', '2023-06-02', '1000 cc', '2,300,000'], ['Motorcycle', '2025-01-15', '125 cc', '235,000']]],
  travel: ['Frequent travellers', ['Destination', 'Left', 'Returned'], [['Dubai', '2025-11-03', '2025-11-10'], ['Istanbul', '2026-04-18', '2026-04-27']]],
  withholding: ['Withholding payments', ['Deducted by', 'Reason', 'Date', 'Tax'], [['Sample Bank', 'Profit on savings', '2026-06-30', '18,000'], ['Sample School', 'Salary', '2026-06-30', '58,800']]],
  cards: ['Credit card payments', ['Card', 'Month', 'Paid'], [['Sample Bank card', '2026-05', '84,000'], ['Sample Bank card', '2026-06', '61,500']]],
  debits: ['Debit transactions', ['Account', 'Date', 'Amount'], [['Sample Bank current', '2026-05-09', '250,000'], ['Sample Bank savings', '2026-06-21', '400,000']]]
};
