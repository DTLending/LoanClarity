const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const source = fs.readFileSync('dist/auth/account.js', 'utf8');
const listeners = {};
const phone = {value: '', selectionStart: 0, selectionEnd: 0, addEventListener(event, fn) { listeners[event] = fn; }, setSelectionRange(a, b) { this.selectionStart = a; this.selectionEnd = b; }};
const context = {form: {phone}};
vm.createContext(context);
vm.runInContext(source.slice(source.indexOf('  function formatPhone('), source.indexOf('  function showHeadshot(')), context);
for (const value of ['5555555555', '(555) 555-5555', '555.555.5555', '+1 (555) 555-5555', '15555555555', '555-555-5555']) {
  phone.value = value; phone.selectionStart = phone.selectionEnd = value.length;
  listeners.input();
  assert.equal(phone.value, '555-555-5555');
  assert.equal(phone.selectionStart, 12);
}
for (const value of ['', '555', '555-55', '+44 20 7946 0958', '555555555555']) {
  phone.value = value; listeners.blur(); assert.equal(phone.value, value);
}
phone.value = '(555) 555-5555 ext. 123'; listeners.blur();
assert.equal(phone.value, '555-555-5555 ext. 123');
phone.value = '5555555555'; phone.selectionStart = phone.selectionEnd = 5; listeners.input();
assert.equal(phone.selectionStart, 6);
assert.match(source, /formatPhoneField\(\);\s+if \(!form.contact_email/);
assert.match(source, /e.preventDefault\(\);\s+formatPhoneField\(\);\s+const row/);
console.log('Account phone: typing, paste, country prefix, extensions, partial input, caret, load and save passed.');
