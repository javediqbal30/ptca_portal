// Courses menu, courses page and the step-by-step registration form.
import { ACADEMY, COURSES } from './academy.js';
export const GENDERS = ['Female', 'Male', 'Other'];
export const PROVINCES = ['Sindh', 'Punjab', 'Khyber Pakhtunkhwa', 'Balochistan', 'Islamabad', 'Azad Jammu and Kashmir', 'Gilgit-Baltistan', 'Outside Pakistan'];
const AREAS = [...new Set(COURSES.map(x => x.area))], MODES = ['Physical', 'Online', 'Hybrid'];
const has = (x, m) => x.modes.toLowerCase().includes(m.toLowerCase());

export const coursesMenu = current => `<details class="drop"><summary${current ? ' aria-current="page"' : ''}>Courses</summary><div class="mega"><div class="megalist">${COURSES.map(x => `<a href="/courses#${x.slug}"><small>${x.area}</small><strong>${x.title}</strong><span>${x.length}</span></a>`).join('')}</div><p><a href="/courses">See all ${COURSES.length} courses</a><a href="/admissions">How to enrol</a></p></div></details>`;

const chips = (name, label, list) => `<fieldset class="chips"><legend>${label}</legend>${['All', ...list].map((t, i) => `<label><input type="radio" name="${name}" value="${i ? t : ''}"${i ? '' : ' checked'}><span>${t}</span></label>`).join('')}</fieldset>`;
export const coursesPage = () => `<h1>Courses at ${ACADEMY.short}</h1><p class="lead">${COURSES.length} programmes in tax, corporate, HR, IP, ERP and e-commerce. Ask admissions for current fees and batch dates.</p>
<form class="filters" data-filter hidden>${chips('area', 'Subject', AREAS)}${chips('mode', 'Class type', MODES)}<p role="status" data-count></p></form>
<div class="cgrid">${COURSES.map(x => `<article class="course a${AREAS.indexOf(x.area)}" id="${x.slug}" data-area="${x.area}" data-mode="${MODES.filter(m => has(x, m)).join(' ')}"><p class="area">${x.area}${x.isNew ? '<b>New</b>' : ''}</p><h2>${x.title}</h2><p>${x.about}</p><ul>${x.points.map(p => `<li>${p}</li>`).join('')}</ul><p class="meta"><strong>${x.length}</strong>${MODES.filter(m => has(x, m)).map(m => `<span>${m}</span>`).join('')}</p><p class="acts"><a class="btn" href="${x.url}">View course</a><a href="/register?course=${x.slug}">Register</a></p></article>`).join('')}</div>
<div class="ask"><div><h2>Not sure which one fits?</h2><p>Tell admissions what you have studied and what work you want to do.</p></div><a class="btn" href="${ACADEMY.whatsapp}">Ask on WhatsApp</a></div>`;

const STEPS = ['Basic information', 'Address', 'Contact information', 'Password', 'Confirmation'];
export const registerForm = ({ inp, esc, error, b, step }) => {
  const pick = (name, label, list, empty, extra = '') => `<label>${label}<select name="${name}" ${extra}><option value="">${empty}</option>${list.map(o => { const [v, t] = [].concat(o, o); return `<option value="${v}"${b[name] === v ? ' selected' : ''}>${t}</option>`; }).join('')}</select></label>`;
  const part = (i, title, body) => `<fieldset data-step><legend><h1 tabindex="-1">${title}</h1></legend>${body}</fieldset>`;
  return `<div class="regbar"><img src="/logo.png" alt="" width="52" height="44"><span>New Registration</span><a href="/">Close</a></div>
<div class="reg" data-wizard data-start="${step}"><ol class="rail">${STEPS.map(s => `<li><span>${s}</span></li>`).join('')}</ol><form method="post" action="/register">${error}
${part(0, 'Enter your personal information', `${inp('name', 'Full name', 'required maxlength="80" autocomplete="name" placeholder="Full name"', b.name)}<div class="fields">${pick('gender', 'Gender (optional)', GENDERS, 'Select gender')}${inp('dob', 'Date of birth (optional)', 'type="date" min="1920-01-01" autocomplete="bday"', b.dob)}</div><p class="sect">Training details</p><div class="fields">${pick('course', 'Course (optional)', COURSES.map(x => [x.slug, x.title]), 'Select course')}${inp('batch', 'Batch (optional)', 'maxlength="40" placeholder="e.g. 2026-A"', b.batch)}</div>`)}
${part(1, 'Enter your address', `<div class="fields">${pick('province', 'Province or region (optional)', PROVINCES, 'Select province')}${inp('city', 'City (optional)', 'maxlength="60" autocomplete="address-level2" placeholder="e.g. Karachi"', b.city)}</div>${inp('address', 'Address (optional)', 'maxlength="160" autocomplete="street-address" placeholder="House, street, area"', b.address)}`)}
${part(2, 'Enter your contact information', `${inp('email', 'Email', 'type="email" required maxlength="120" autocomplete="email" placeholder="you@example.com"', b.email)}<p class="hint">You will log in with this email.</p>${inp('phone', 'Mobile number (optional)', 'type="tel" maxlength="20" pattern="[+0-9 \\-]{7,20}" title="Use 7 to 20 digits, spaces, + or -" autocomplete="tel" placeholder="03XX XXXXXXX"', b.phone)}`)}
${part(3, 'Choose a password', `${inp('password', 'Password', 'type="password" required minlength="8" maxlength="200" autocomplete="new-password"')}<p class="hint">Use at least 8 characters.</p>${inp('confirm', 'Type it again', 'type="password" required maxlength="200" autocomplete="new-password"')}`)}
${part(4, 'Check and confirm', '<dl class="review" data-review></dl><p>By creating an account you accept how the portal stores your details. <a href="/privacy" target="_blank">Read the privacy note</a></p>')}
<p class="regnav"><button type="button" class="ghost" data-back hidden>Back</button><button data-next>Create account</button></p><p class="muted">Already registered? <a href="/login">Log in</a>. We don’t ask for your CNIC.</p></form></div>`;
};
