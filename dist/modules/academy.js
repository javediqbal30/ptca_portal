// Academy details shown on the portal. Edit here when anything changes.
export const ACADEMY = {
  name: 'Prime Tax and Corporate Academy', short: 'PTCA', site: 'https://ptcapakistan.pk/',
  phone: '+92 310 5070070', tel: '+923105070070', whatsapp: 'https://wa.me/923105070070', email: 'info@ptcapakistan.pk',
  address: 'Office No. 301, Plot 1/6-C, PECHS Block 6, Shahrah-e-Faisal, Karachi 75500, Pakistan',
  map: 'https://www.google.com/maps/search/?api=1&query=PTCA+PECHS+Block+6+Shahrah-e-Faisal+Karachi',
  enroll: 'https://ptcapakistan.pk/enroll/', lms: 'https://ptca.zenslearn.org/',
  social: [['Facebook', 'https://www.facebook.com/share/19Uh1xiLN4/'], ['Instagram', 'https://www.instagram.com/primetaxcorporateacademy'], ['YouTube', 'https://www.youtube.com/@PrimeTaxCorporateAcademy']]
};
const c = (title, area, length, modes, about, slug, points, isNew = false) => ({ title, area, length, modes, about, slug, points, isNew, url: `https://ptcapakistan.pk/courses/${slug}/` });
export const COURSES = [
  c('Advanced Certificate in Taxation & Litigation', 'Taxation', '30–40 hours', 'Physical, online, hybrid', 'For people who already file returns and now need to handle audits, notices and appeals.', 'advanced-taxation-litigation-course', ['Handle income tax and sales tax compliance', 'Reply to notices and show-cause proceedings']),
  c('Certified Sales Tax Specialist', 'Taxation', '3 months', 'Physical, online, hybrid', 'Covers a sales tax file from first registration through invoices, monthly returns and refunds.', 'sales-tax-course-pakistan', ['Register for NTN and STRN and use IRIS', 'Raise sales tax invoices and e-invoices']),
  c('Foundation Certification in Tax & Corporate', 'Taxation', '48–50 hours', 'Physical, online, hybrid', 'The place to begin if tax and company secretarial work are both new to you.', 'foundation-tax-corporate-course', ['Handle core income tax and sales tax work', 'Prepare replies to notices']),
  c('Corporate Law and Secretarial Practices', 'Corporate', '12 weeks', 'Physical, online, hybrid', 'Setting up a company, filing with SECP and keeping its meetings and registers in order.', 'company-secretary-course-pakistan', ['Apply Pakistan company law at work', 'Incorporate a company and finish the follow-up filings']),
  c('Certified Human Resource Professional (CHRP)', 'Human resources', '3 months', 'Physical, online', 'Hiring, pay, performance and employment law for people working in HR.', 'chrp-hr-course-karachi', ['Recruit, select and onboard staff', 'Manage performance and engagement']),
  c('Intellectual Property', 'Intellectual property', '4 months', 'Online, hybrid', 'The main kinds of IP right, and how each is registered and protected in Pakistan.', 'intellectual-property-course-pakistan', ['Tell the main types of IP right apart', 'Know how each is protected in Pakistan']),
  c('ERPNext Installation, Customization & Implementation', 'Technology and ERP', '4 months (16 weeks)', 'Online, hybrid', 'Set up ERPNext, adapt it to a business and take it live.', 'erpnext-course-pakistan', ['Map business processes in an ERP', 'Install ERPNext with Bench, Docker or Frappe Cloud'], true),
  c('AI-Powered Local E-Commerce', 'E-commerce', '4 months', 'Physical, online, hybrid', 'Open and run a Daraz or Shopify store, using AI tools for design and advertising.', 'ai-ecommerce-course-pakistan', ['Launch a verified Daraz store', 'Complete NTN registration for online selling'], true)
];
export const MENTORS = [
  ['Zohaib Akhtar', 'Senior Manager Taxation', '15+ years', 'Income tax, sales tax, registration, return filing', 'zohaib-akhtar'],
  ['Rukhsana Rustam Khan', 'Senior Vice President, Corporate Affairs; advocate and corporate trainer', '20+ years', 'Corporate governance, regulatory compliance, company secretarial practice', 'rukhsana-rustam-khan'],
  ['Asim Zaman', 'HR and administration professional', '10+ years', 'Human resources, recruitment, business operations', 'asim-zaman'],
  ['Maaz Ali', 'E-commerce business owner', '6+ years', 'Daraz, Shopify and Amazon', 'maaz-ali']
];
