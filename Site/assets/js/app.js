const $ = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));

const escapeHtml = (unsafe) => {
  if (unsafe === null || unsafe === undefined) return '';
  return String(unsafe)
     .replaceAll('&', '&amp;')
     .replaceAll('<', '&lt;')
     .replaceAll('>', '&gt;')
     .replaceAll('"', '&quot;')
     .replaceAll("'", '&#039;');
};

const safeSetText = (el, text) => { if (!el) return; el.textContent = text; };

let ALL_PRODUCTS = [];
let CURRENT_USER = null;

const Auth = {
  getUsers() {
    try { return JSON.parse(localStorage.getItem('demo_users') || '[]'); }
    catch (e) { console.warn('Auth.getUsers parse error', e); return []; }
  },
  saveUsers(users) {
    localStorage.setItem('demo_users', JSON.stringify(users));
  },
  getCurrentUser() {
    const userId = localStorage.getItem('demo_currentUser');
    if (!userId) return null;
    const users = Auth.getUsers();
    return users.find(u => u.id === Number(userId)) || null;
  },
  register(name, email, password) {
    const users = Auth.getUsers();
    if (users.some(u => u.email === email)) {
      return { success: false, message: 'A user with this email already exists.' };
    }
    const newUser = { id: Date.now(), name, email, password };
    users.push(newUser);
    Auth.saveUsers(users);
    return Auth.login(email, password);
  },
  login(email, password) {
    const users = Auth.getUsers();
    const user = users.find(u => u.email === email && u.password === password);
    if (user) {
      localStorage.setItem('demo_currentUser', user.id);
      CURRENT_USER = user;
      return { success: true, user };
    }
    return { success: false, message: 'Invalid email or password.' };
  },
  logout() {
    localStorage.removeItem('demo_currentUser');
    CURRENT_USER = null;
    updateCartCount();
    const page = document.body.dataset.page;
    if (page === 'profile') renderProfile();
    const headerRegister = document.getElementById('header-register');
    if (headerRegister) headerRegister.style.display = '';
    showToast('You have been logged out');
  },
  isLoggedIn() {
    return !!Auth.getCurrentUser();
  }
};

const Orders = {
  getAllOrders() {
    try { return JSON.parse(localStorage.getItem('demo_all_orders') || '[]'); }
    catch (e) { console.warn('Orders.getAllOrders parse error', e); return []; }
  },
  saveAllOrders(orders) {
    localStorage.setItem('demo_all_orders', JSON.stringify(orders));
  },
  createOrder(orderData) {
    if (!CURRENT_USER) { console.error('Cannot create order without a user'); return null; }
    const all = Orders.getAllOrders();
    const newOrder = { ...orderData, userId: CURRENT_USER.id, id: Date.now(), date: new Date().toISOString() };
    all.push(newOrder);
    Orders.saveAllOrders(all);
    saveCart([]);
    return newOrder;
  },
  getOrdersForCurrentUser() {
    if (!CURRENT_USER) return [];
    return Orders.getAllOrders().filter(o => o.userId === CURRENT_USER.id)
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }
};

const Theme = {
  init() {
    this.toggleBtn = document.getElementById('theme-toggle');
    if (!this.toggleBtn) return;
    
    this.toggleBtn.addEventListener('click', () => this.toggleTheme());
    this.applyTheme();
  },
  applyTheme() {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
      document.body.classList.add('dark-mode');
    } else if (savedTheme === 'light') {
      document.body.classList.remove('dark-mode');
    } 
    else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      document.body.classList.add('dark-mode');
    }
  },
  toggleTheme() {
    const isDark = document.body.classList.toggle('dark-mode');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
  }
};

function showToast(message) {
  const container = $('#toast-container');
  if (!container) {
    console.warn('#toast-container not found, using alert()');
    alert(message);
    return;
  }
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  container.append(toast);
  setTimeout(() => toast.remove(), 3000);
}

function animateCartButton() {
  const cartBadge = $('.header-cart .badge');
  if (!cartBadge) return;
  cartBadge.classList.add('shake');
  setTimeout(() => cartBadge.classList.remove('shake'), 500);
}

function initResponsiveNav() {
  const header = document.querySelector('header');
  const nav = document.querySelector('header nav');
  const toggle = document.getElementById('nav-toggle');
  const mainEl = document.querySelector('main');
  if (!header || !nav || !toggle) {
    console.warn('Responsive nav elements not found (header, nav, #nav-toggle)');
    return;
  }

  function adjustMainPadding() {
    const h = header.offsetHeight || 63;
    if (mainEl) mainEl.style.paddingTop = `calc(${h}px + var(--gap))`;
  }
  adjustMainPadding();
  window.addEventListener('resize', adjustMainPadding); 

  toggle.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = nav.classList.contains('open');
    if (open) { 
      nav.classList.remove('open'); 
      document.body.classList.remove('menu-open'); 
    } else { 
      nav.classList.add('open'); 
      document.body.classList.add('menu-open'); 
    }
  });

  document.addEventListener('click', (e) => {
    if (!nav.classList.contains('open')) return;
    if (!nav.contains(e.target) && !toggle.contains(e.target)) { 
      nav.classList.remove('open'); 
      document.body.classList.remove('menu-open'); 
    }
  });

  nav.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    nav.classList.remove('open'); document.body.classList.remove('menu-open');
  });
}

function initHeroSlider() {
  const slides = $$('.hero-slide');
  if (!slides.length) return;
  let current = 0;
  setInterval(() => {
    slides[current].classList.remove('active');
    current = (current + 1) % slides.length;
    slides[current].classList.add('active');
  }, 5000);
}

function initScrollAnimations() {
  const sections = $$('.animate-in');
  const obs = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        en.target.classList.add('visible');
        obs.unobserve(en.target);
      }
    });
  }, { threshold: 0.1 });
  sections.forEach(s => obs.observe(s));
}

async function fetchProducts(retry = 0) {
  try {
    const res = await fetch('products.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    ALL_PRODUCTS = await res.json();
    console.log('Products loaded', ALL_PRODUCTS.length);
  } catch (err) {
    console.error('fetchProducts error', err);
    const grid = $('#catalog-grid') || $('#home-grid');
    if (grid) grid.innerHTML = '<div class="card muted">Failed to load products. Please try refreshing the page.</div>';
    if (retry < 2) {
      setTimeout(() => fetchProducts(retry + 1), 800 * (retry + 1));
    }
  }
}

function validateForm(formData, fields) {
  const errors = {};
  for (const f of fields) {
    const value = (formData.get(f.name) || '').trim();
    if (f.required && !value) {
      errors[f.name] = 'This field is required.';
      continue;
    }
    if (f.minLength && value.length < f.minLength) {
      errors[f.name] = `Minimum ${f.minLength} characters.`;
    }
    if (f.type === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      errors[f.name] = 'Please enter a valid email.';
    }
    if (f.type === 'phone' && value && (!value.startsWith('+') || value.length < 8)) {
      errors[f.name] = 'Please enter a phone number in the format +7...';
    }
  }
  return errors;
}
function showErrors(form, errors) {
  for (const key in errors) {
    const input = form.querySelector(`[name="${key}"]`);
    if (input) input.classList.add('invalid');
    const err = form.querySelector(`.form-error[data-for="${key}"]`);
    if (err) { err.textContent = errors[key]; err.classList.add('visible'); }
  }
}
function clearErrors(form) {
  if (!form) return;
  form.querySelectorAll('.invalid').forEach(el => el.classList.remove('invalid'));
  form.querySelectorAll('.form-error.visible').forEach(el => { el.classList.remove('visible'); el.textContent = ''; });
}

function getCart() {
  try { return JSON.parse(localStorage.getItem('demo_cart') || '[]'); }
  catch (e) { return []; }
}
function saveCart(cart) {
  localStorage.setItem('demo_cart', JSON.stringify(cart));
  updateCartCount();
}
function addToCart(product, qty = 1) {
  const cart = getCart();
  const found = cart.find(i => i.id === product.id);
  if (found) found.qty += qty;
  else cart.push({ id: product.id, name: product.name, price: product.price, img: product.img, qty });
  saveCart(cart);
  showToast(`${product.name} added to cart`);
  animateCartButton();
}
function updateCartCount() {
  const total = getCart().reduce((s, i) => s + i.qty, 0);
  const el = document.getElementById('cart-count');
  if (el) {
    el.textContent = total;
    el.style.display = total > 0 ? '' : 'none';
  }
}

function createProductCard(product) {
  const wrapper = document.createElement('div');
  wrapper.className = 'col-lg-3 col-md-4 col-sm-6 col-12 mb-4';
  
  wrapper.innerHTML = `
    <div class="product">
      <a href="product.html?id=${product.id}" class="thumb">
        <img src="${escapeHtml(product.img)}" alt="${escapeHtml(product.name)}" class="product-thumb-img">
      </a>
      <div class="product-info">
        <a href="product.html?id=${product.id}" class="product-name-link">
          <div class="product-name">${escapeHtml(product.name)}</div>
        </a>
        <div class="product-category">${escapeHtml(product.category)}</div>
      </div>
      <div class="meta">
        <div class="price">₸ ${escapeHtml(product.price)}</div>
        <button class="btn small add-to-cart-btn" data-id="${product.id}">Add to Cart</button>
      </div>
    </div>
  `;

  const btn = wrapper.querySelector('.add-to-cart-btn');
  if(btn) {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const p = ALL_PRODUCTS.find(p => p.id === product.id);
      if(p) addToCart(p, 1);
    });
  }

  return wrapper;
}

function renderHome() {
  const grid = $('#home-grid');
  if (!grid) return;
  const popular = ALL_PRODUCTS.slice(0, 4);
  grid.innerHTML = '';
  popular.forEach(p => grid.appendChild(createProductCard(p)));

  const newGrid = $('#new-grid');
  if (newGrid) {
    const news = ALL_PRODUCTS.slice(4, 6);
    newGrid.innerHTML = '';
    news.forEach(p => newGrid.appendChild(createProductCard(p)));
  }

  const searchForm = $('#search-form-home');
  if (searchForm) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = ($('#q')?.value || '').trim();
      location.href = 'catalog.html?search=' + encodeURIComponent(q);
    });
  }

  initHeroSlider();
  initScrollAnimations();
}

function renderCatalog() {
  const grid = $('#catalog-grid');
  if (!grid) return;
  const params = parseQuery();
  const q = (params.search || '').toLowerCase();
  
  const desc = $('#catalog-desc');
  if (desc && q) {
    desc.innerHTML = `Search results for: <mark>${escapeHtml(q)}</mark>`;
  }

  let out = ALL_PRODUCTS.slice();
  if (q) {
    out = out.filter(p => 
      (p.name || '').toLowerCase().includes(q) || 
      (p.desc || '').toLowerCase().includes(q) ||
      (p.category || '').toLowerCase().includes(q)
    );
  }

  grid.innerHTML = '';
  if (out.length) {
    out.forEach(product => grid.appendChild(createProductCard(product)));
  } else {
    grid.innerHTML = `<div class="col-12"><div class="card muted center">Nothing found for "${escapeHtml(q)}".</div></div>`;
  }
}

function renderProduct() {
  const params = parseQuery();
  const id = Number(params.id);
  const product = ALL_PRODUCTS.find(p => p.id === id);
  const root = $('#product-root');
  if (!root) return;

  if (!product) {
    root.innerHTML = '<div class="card muted">Product not found.</div>';
    return;
  }

  root.innerHTML = `
    <div class="product-view">
      <div class="product-view-thumb card">
        <img src="${escapeHtml(product.img)}" alt="${escapeHtml(product.name)}" class="product-view-img">
      </div>
      <div class="product-view-details">
        <h1 class="product-view-title">${escapeHtml(product.name)}</h1>
        <div class="product-category muted mb-16">Category: ${escapeHtml(product.category)}</div>
        <p class="product-view-description">${escapeHtml(product.desc)}</p>
        <div class="product-view-price mt-16">₸ ${escapeHtml(product.price)}</div>
        
        <div class="form-group mt-16">
          <label for="qty" class="form-label">Quantity:</label>
          <input id="qty" type="number" value="1" min="1" max="99">
        </div>
        
        <div class="product-view-actions">
          <button id="add-cart" class="btn">Add to Cart</button>
          <a href="catalog.html" class="btn ghost">Back to Catalog</a>
        </div>
      </div>
    </div>
  `;

  $('#add-cart').addEventListener('click', () => {
    const v = parseInt($('#qty')?.value || 1) || 1;
    addToCart(product, v);
  });
}

function renderCart() {
  const root = $('#cart-root');
  if (!root) return;
  
  const cart = getCart();
  
  if (!cart.length) {
    root.innerHTML = `
      <div class="card muted center">
        <h2 class="page-title">Your cart is empty</h2>
        <p class="mt-16">Looks like you haven't added anything yet.</p>
        <a href="catalog.html" class="btn mt-16">Go to Catalog</a>
      </div>
    `;
    return;
  }

  const itemsHtml = cart.map(item => `
    <div class="cart-item" data-id="${item.id}">
      <div class="cart-item-thumb">
        <img src="${escapeHtml(item.img)}" alt="${escapeHtml(item.name)}">
      </div>
      <div class="cart-item-info">
        <div class="cart-item-name">${escapeHtml(item.name)}</div>
        <div class="cart-item-price">₸ ${escapeHtml(item.price)}</div>
      </div>
      <div class="cart-item-controls">
        <input class="cart-item-qty" data-id="${item.id}" type="number" value="${item.qty}" min="1" max="99">
        <button class="btn ghost small remove" data-id="${item.id}">Remove</button>
      </div>
    </div>
  `).join('');

  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);

  root.innerHTML = `
    <div class="card">
      <h2 class="page-title">Your Cart</h2>
      <div id="cart-item-list">${itemsHtml}</div>
      <div class="cart-summary">
        <div class="cart-summary-line">
          <span>Total:</span>
          <span class="cart-summary-total">₸ ${total}</span>
        </div>
        <div class="checkout-actions">
          <a href="catalog.html" class="btn ghost">Continue Shopping</a>
          <a class="btn" id="to-checkout">Proceed to Checkout</a>
        </div>
      </div>
    </div>
  `;

  root.addEventListener('change', function onChange(e) {
    if (e.target.matches('.cart-item-qty')) {
      const id = Number(e.target.dataset.id);
      const v = Math.max(1, Number(e.target.value) || 1);
      const c = getCart();
      const it = c.find(x => x.id === id);
      if (it) it.qty = v;
      saveCart(c);
      renderCart();
    }
  });

  root.addEventListener('click', function onClick(e) {
    e.preventDefault();
    if (e.target.matches('.remove')) {
      const id = Number(e.target.dataset.id);
      const c = getCart().filter(x => x.id !== id);
      saveCart(c);
      renderCart();
    }
    if (e.target.id === 'to-checkout') {
      location.href = 'checkout.html';
    }
    if (e.target.matches('.btn.ghost') && e.target.href) {
      location.href = e.target.href;
    }
  });
}

function renderCheckout() {
  const root = $('#checkout-root');
  if (!root) return;
  root.innerHTML = '';
  const cart = getCart();
  if (!CURRENT_USER) {
    const card = document.createElement('div');
    card.className = 'card muted center';
    card.innerHTML = `
      <h2 class="page-title">You are not logged in</h2>
      <p>Please <a href="profile.html" class="link">log in or register</a> to place an order.</p>
    `;
    root.appendChild(card);
    return;
  }
  if (!cart.length) {
    const empty = document.createElement('div');
    empty.className = 'card muted';
    empty.innerHTML = 'Your cart is empty. <a href="catalog.html" class="link">Back to catalog</a>';
    root.appendChild(empty);
    return;
  }

  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = `
    <h2 class="page-title">Checkout</h2>
    <div class="checkout-grid">
      <div>
        <form id="checkout-form" novalidate> 
          <p>You are placing an order as <strong>${escapeHtml(CURRENT_USER.name)}</strong> (${escapeHtml(CURRENT_USER.email)})</p>
          <hr class="form-divider">
          <div class="form-group">
            <label for="phone">Phone</label>
            <input name="phone" id="phone" required placeholder="+7...">
            <div class="form-error" data-for="phone"></div>
          </div>
          <div class="form-group">
            <label for="address">Address</label>
            <textarea name="address" id="address" required placeholder="City, street, building, apartment..."></textarea>
            <div class="form-error" data-for="address"></div>
          </div>
          <div class="form-group">
            <label for="pay">Payment Method</label>
            <select name="pay" id="pay" required>
              <option value="card">Card on delivery</option>
              <option value="cash">Cash</option>
            </select>
          </div>
          <div class="checkout-actions">
            <button class="btn" type="submit">Confirm Order</button>
            <a class="btn ghost" id="cancel">Cancel</a>
          </div>
        </form>
      </div>
      <div class="card" id="checkout-summary">
        <h3 class="section-title">Your Order</h3>
        ${cart.map(item => `
          <div class="cart-item-mini">
            <img src="${escapeHtml(item.img)}" alt="" class="cart-item-mini-img">
            <div class="cart-item-mini-info">
              <div class="cart-item-name">${escapeHtml(item.name)}</div>
              <div class="text-small">${escapeHtml(item.qty)} pcs. x ₸ ${escapeHtml(item.price)}</div>
            </div>
            <div class="cart-item-mini-total">₸ ${item.qty * item.price}</div>
          </div>
        `).join('')}
        <div class="cart-summary-line mt-16">
          <span>Items:</span>
          <strong>${cart.reduce((s, i) => s + i.qty, 0)} pcs.</strong>
        </div>
        <div class="cart-summary-line mt-8">
          <span>Total:</span>
          <strong class="cart-summary-total">₸ ${total}</strong>
        </div>
      </div>
    </div>
  `;
  root.appendChild(card);

  const form = $('#checkout-form');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const formData = new FormData(form);
      const rules = [
        { name: 'phone', type: 'phone', required: true },
        { name: 'address', required: true, minLength: 10 }
      ];
      const errors = validateForm(formData, rules);
      clearErrors(form);
      if (Object.keys(errors).length > 0) {
        showErrors(form, errors);
        showToast('Please correct the errors in the form');
        return;
      }
      const orderData = { items: cart, customer: Object.fromEntries(formData), total };
      const newOrder = Orders.createOrder(orderData);
      if (!newOrder) { showToast('Error creating order'); return; }
      root.innerHTML = `
        <div class="card center">
          <h2 class="page-title">Thank you, your order is confirmed!</h2>
          <p class="muted">Your order number is: ${newOrder.id}.<br/>We will contact you shortly.</p>
          <br/>
          <a href="profile.html" class="btn">View Order History</a>
        </div>
      `;
      updateCartCount();
    });
  }
  $('#cancel')?.addEventListener('click', (e) => { e.preventDefault(); location.href = 'cart.html'; });
}

function renderProfile() {
  const root = $('#profile-root');
  if (!root) return;

  const headerRegister = document.getElementById('header-register');
  if (headerRegister) headerRegister.style.display = CURRENT_USER ? 'none' : '';

  root.innerHTML = '';
  if (CURRENT_USER) {
    const orders = Orders.getOrdersForCurrentUser();
    
    const ordersHtml = orders.length ? orders.map(order => {
      const itemsHtml = order.items.map(item => `
          <div class="order-item">
            <img src="${escapeHtml(item.img)}" alt="${escapeHtml(item.name)}">
            <div>
              <div class="order-item-name">${escapeHtml(item.name)}</div>
              <div class="muted" style="font-size:12px">₸ ${escapeHtml(item.price)}</div>
            </div>
            <div class="order-item-qty">x ${escapeHtml(item.qty)}</div>
          </div>
        `).join('');
        
        return `
          <div class="order-card">
            <div class="order-header">
              <div>
                <div class="order-id">Order #${escapeHtml(order.id)}</div>
                <div class="order-date">${escapeHtml(new Date(order.date).toLocaleString('en-US'))}</div>
              </div>
              <div class="order-total">₸ ${escapeHtml(order.total)}</div>
            </div>
            <div class="order-item-list">${itemsHtml}</div>
          </div>
        `;
      }).join('') : '<p class="muted">You have no orders yet.</p>';

    root.innerHTML = `
      <div class="card">
        <div class="profile-header">
          <div>
            <h2 class="page-title">Profile: ${escapeHtml(CURRENT_USER.name)}</h2>
            <p class="muted">Email: ${escapeHtml(CURRENT_USER.email)}</p>
          </div>
          <button id="logout-btn" class="btn ghost small">Log out</button>
        </div>
        
        <h3 class="section-title mt-20">Order History</h3>
        <div class="order-history">${ordersHtml}</div>
      </div>
    `;

    $('#logout-btn')?.addEventListener('click', () => Auth.logout());
    return;
  }

  const wrap = document.createElement('div');
  wrap.className = 'card auth-card';
  wrap.innerHTML = `
    <div class="auth-tabs">
      <div id="tab-login" class="auth-tab active">Log In</div>
      <div id="tab-reg" class="auth-tab">Register</div>
    </div>
    <form id="login-form" class="auth-form">
      <div class="form-group">
        <label for="login-email">Email</label>
        <input id="login-email" name="email" type="email" required>
        <div class="form-error" data-for="email"></div>
      </div>
      <div class="form-group">
        <label for="login-pass">Password</label>
        <input id="login-pass" name="password" type="password" required>
        <div class="form-error" data-for="password"></div>
      </div>
      <button type="submit" class="btn">Log In</button>
    </form>
    <form id="reg-form" class="auth-form hidden">
      <div class="form-group">
        <label for="reg-name">Your Name</label>
        <input id="reg-name" name="name" type="text" required>
        <div class="form-error" data-for="name"></div>
      </div>
      <div class="form-group">
        <label for="reg-email">Email</label>
        <input id="reg-email" name="email" type="email" required>
        <div class="form-error" data-for="email"></div>
      </div>
      <div class="form-group">
        <label for="reg-pass">Password</label>
        <input id="reg-pass" name="password" type="password" required>
        <div class="form-error" data-for="password"></div>
      </div>
      <button type="submit" class="btn">Create Account</button>
    </form>
  `;
  root.appendChild(wrap);

  const tabLogin = $('#tab-login');
  const tabReg = $('#tab-reg');
  const formLogin = $('#login-form');
  const formReg = $('#reg-form');

  tabLogin.addEventListener('click', () => {
    tabLogin.classList.add('active');
    tabReg.classList.remove('active');
    formLogin.classList.remove('hidden');
    formReg.classList.add('hidden');
  });
  tabReg.addEventListener('click', () => {
    tabLogin.classList.remove('active');
    tabReg.classList.add('active');
    formLogin.classList.add('hidden');
    formReg.classList.remove('hidden');
  });

  formLogin.addEventListener('submit', (e) => {
    e.preventDefault();
    clearErrors(formLogin);
    const fd = new FormData(formLogin);
    const res = Auth.login(fd.get('email'), fd.get('password'));
    if (res.success) {
      CURRENT_USER = res.user;
      updateCartCount();
      renderProfile();
    } else {
      showErrors(formLogin, { email: res.message, password: ' ' });
      showToast(res.message);
    }
  });
  formReg.addEventListener('submit', (e) => {
    e.preventDefault();
    clearErrors(formReg);
    const fd = new FormData(formReg);
    const name = fd.get('name'), email = fd.get('email'), pass = fd.get('password');
    const res = Auth.register(name, email, pass);
    if (res.success) {
      CURRENT_USER = res.user;
      updateCartCount();
      renderProfile();
    } else {
      showErrors(formReg, { email: res.message });
      showToast(res.message);
    }
  });
}

function parseQuery(qs) {
  if (!qs) qs = location.search;
  if (!qs) return {};
  return Object.fromEntries(new URLSearchParams(qs));
}

document.addEventListener('DOMContentLoaded', async () => {
  Theme.init();

  CURRENT_USER = Auth.getCurrentUser();
  console.log('CURRENT_USER', CURRENT_USER);

  updateCartCount();

  const headerRegister = document.getElementById('header-register');
  if (headerRegister) headerRegister.style.display = CURRENT_USER ? 'none' : '';

  await fetchProducts();

  initResponsiveNav();

  const page = document.body.dataset.page;
  if (page === 'home') renderHome();
  if (page === 'catalog') renderCatalog();
  if (page === 'product') renderProduct();
  if (page === 'cart') renderCart();
  if (page === 'checkout') renderCheckout();
  if (page === 'profile') renderProfile();
});