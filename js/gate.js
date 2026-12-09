// SIGN-IN WALL: customers must sign in (or sign up with name + phone + password) before using the shop,
// like a shopping app. Only when the site runs on the server (js/config.js API_URL); never on the admin page.
import { onAuthStateChanged, signInWithPhone, signUpWithPhone } from './server/auth.js';
import { call } from './server/api.js';
import { API_URL } from './config.js';

const ERR = {
  'auth/invalid-credential': ['Số điện thoại hoặc mật khẩu không đúng.', 'Wrong phone number or password.'],
  'auth/invalid-phone': ['Số điện thoại chưa đúng (10 số, ví dụ 713 555 0101).', 'Please enter a valid 10-digit US phone number.'],
  'auth/phone-already-in-use': ['Số điện thoại này đã có tài khoản. Hãy chọn Đăng nhập.', 'This phone number already has an account. Please sign in.'],
  'auth/missing-name': ['Vui lòng nhập họ và tên.', 'Please enter your name.'],
  'auth/weak-password': ['Mật khẩu cần ít nhất 8 ký tự.', 'Password must be at least 8 characters.'],
  'auth/too-many-requests': ['Bạn thử quá nhiều lần. Vui lòng đợi vài phút rồi thử lại.', 'Too many attempts. Please wait a few minutes.'],
  'resource-exhausted': ['Bạn thử quá nhiều lần. Vui lòng đợi rồi thử lại.', 'Too many attempts. Please try again later.'],
  'auth/network-request-failed': ['Lỗi mạng. Kiểm tra kết nối rồi thử lại.', 'Network error. Check your connection.']
};
const errText = e => tr(...(ERR[e && e.code] || ['Có lỗi xảy ra. Vui lòng thử lại.', 'Something went wrong. Please try again.']));

let el = null;
let mode = 'signup';

function req(label) {
  return `${label} <span class="gate-req">(${tr('BẮT BUỘC', 'REQUIRED')})</span>`;
}

function render() {
  if (!el) return;
  const signup = mode === 'signup';
  el.innerHTML = `
    <div class="gate-card" role="dialog" aria-modal="true" aria-labelledby="gate-title">
      <img class="gate-logo" src="images/logo.jpg" alt="Style by BaoAnh">
      <h2 id="gate-title" class="gate-title">${signup ? tr('ĐĂNG KÝ TÀI KHOẢN', 'CREATE AN ACCOUNT') : tr('ĐĂNG NHẬP', 'SIGN IN')}</h2>
      <p class="gate-must">${tr('BẮT BUỘC ĐĂNG KÝ HOẶC ĐĂNG NHẬP ĐỂ MUA HÀNG VÀ THEO DÕI ĐƠN HÀNG', 'SIGN UP OR SIGN IN TO SHOP AND TRACK YOUR ORDERS')}</p>
      <div class="gate-tabs" role="tablist">
        <button type="button" role="tab" data-gate-mode="signup" aria-selected="${signup}">${tr('Đăng ký', 'Sign up')}</button>
        <button type="button" role="tab" data-gate-mode="signin" aria-selected="${!signup}">${tr('Đăng nhập', 'Sign in')}</button>
      </div>
      <form id="gate-form" novalidate>
        ${signup ? `<div class="field"><label for="g-name">${req(tr('Họ và tên', 'Full name'))}</label>
          <input id="g-name" autocomplete="name" required maxlength="80"></div>` : ''}
        <div class="field"><label for="g-phone">${req(tr('Số điện thoại', 'Phone number'))}</label>
          <input id="g-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="(713) 555-0101" required maxlength="20"></div>
        <div class="field"><label for="g-pw">${req(tr('Mật khẩu', 'Password'))}</label>
          <input id="g-pw" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" required minlength="8">
          ${signup ? `<small class="muted">${tr('Ít nhất 8 ký tự', 'At least 8 characters')}</small>` : ''}</div>
        <p class="form-error gate-error" role="alert"></p>
        <button type="submit" class="btn btn-primary btn-block">${signup ? tr('Đăng ký', 'Sign up') : tr('Đăng nhập', 'Sign in')}</button>
      </form>
      <p class="gate-help">${signup
        ? `${tr('Đã có tài khoản?', 'Already have an account?')} <button type="button" class="link-btn" data-gate-mode="signin">${tr('Đăng nhập', 'Sign in')}</button>`
        : `${tr('Quên mật khẩu? Gọi hoặc nhắn shop', 'Forgot your password? Call or text us at')} <a href="tel:${CONTACT.phone}">${CONTACT.phoneText}</a>`}</p>
    </div>`;
}

function show() {
  if (el) return;
  el = document.createElement('div');
  el.className = 'gate';
  document.body.appendChild(el);
  document.documentElement.classList.add('gate-open');
  render();
  el.querySelector('input').focus();
}
function hide() {
  if (!el) return;
  el.remove();
  el = null;
  document.documentElement.classList.remove('gate-open');
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-gate-mode]');
  if (!b || !el) return;
  const keep = { phone: el.querySelector('#g-phone')?.value || '' };
  mode = b.dataset.gateMode;
  render();
  el.querySelector('#g-phone').value = keep.phone;
  el.querySelector(mode === 'signup' ? '#g-name' : '#g-phone').focus();
});

document.addEventListener('submit', async e => {
  if (e.target.id !== 'gate-form') return;
  e.preventDefault();
  const f = e.target;
  const err = f.querySelector('.gate-error');
  const name = f.querySelector('#g-name')?.value.trim() || '';
  const phone = f.querySelector('#g-phone').value.trim();
  const pw = f.querySelector('#g-pw').value;
  err.textContent = '';
  if (mode === 'signup' && !name) { err.textContent = errText({ code: 'auth/missing-name' }); return f.querySelector('#g-name').focus(); }
  if (phone.replace(/\D/g, '').length < 10) { err.textContent = errText({ code: 'auth/invalid-phone' }); return f.querySelector('#g-phone').focus(); }
  if (pw.length < 8) { err.textContent = errText({ code: mode === 'signup' ? 'auth/weak-password' : 'auth/invalid-credential' }); return f.querySelector('#g-pw').focus(); }
  const btn = f.querySelector('button[type=submit]');
  btn.disabled = true;
  try {
    if (mode === 'signup') {
      const { user } = await signUpWithPhone(name, phone, pw);
      // keep name and phone on the account so checkout fills them in
      await call('set', { col: 'users', id: user.uid, data: { name, phone: user.phone || phone }, merge: true }).catch(() => {});
    } else {
      await signInWithPhone(phone, pw);
    }
  } catch (ex) {
    err.textContent = errText(ex);
    btn.disabled = false;
  }
});

document.addEventListener('langchange', render);

if (API_URL && !document.body.classList.contains('admin')) {
  onAuthStateChanged(null, user => (user ? hide() : show()));
}
