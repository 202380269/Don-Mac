/* ═══════════════════════════════════════════════
   DON MACCHIATOS — MAIN JAVASCRIPT
   Handles: Cart AJAX, navbar, filter tabs
   ═══════════════════════════════════════════════ */

'use strict';

// ─────────────────────────────────────────────
// CSRF TOKEN UTILITY
// Django requires this token in every POST request
// It reads it from the browser's cookies
// ─────────────────────────────────────────────
function getCookie(name) {
    let cookieValue = null;
    if (document.cookie && document.cookie !== '') {
        const cookies = document.cookie.split(';');
        for (let cookie of cookies) {
            cookie = cookie.trim();
            if (cookie.startsWith(name + '=')) {
                cookieValue = decodeURIComponent(cookie.slice(name.length + 1));
                break;
            }
        }
    }
    return cookieValue;
}

// This is the CSRF token Django uses to verify requests are from our own site
const CSRF_TOKEN = getCookie('csrftoken');

// ─────────────────────────────────────────────
// CART BADGE UPDATE
// ─────────────────────────────────────────────
function updateCartBadge(count) {
    const badge = document.getElementById('cart-badge');
    if (badge) {
        badge.textContent = count > 0 ? count : '';
        // The CSS hides the badge when it's empty via :empty selector
    }
}

// ─────────────────────────────────────────────
// SHOW TOAST NOTIFICATION
// A small popup message in the corner
// ─────────────────────────────────────────────
function showToast(message, type = 'success') {
    // Create the toast element
    const toast = document.createElement('div');
    toast.className = `message message--${type}`;
    toast.innerHTML = `
        <span>${message}</span>
        <button class="message__close" onclick="this.parentElement.remove()">×</button>
    `;

    // Find or create the messages container
    let container = document.querySelector('.messages-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'messages-container';
        document.body.appendChild(container);
    }

    container.appendChild(toast);

    // Auto-remove after 3 seconds
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(20px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ─────────────────────────────────────────────
// ADD TO CART
// Called when any "Add to Cart" button is clicked
// ─────────────────────────────────────────────
async function addToCart(itemId, itemName) {
    try {
        // fetch() sends an HTTP request without reloading the page
        const response = await fetch(`/cart/add/${itemId}/`, {
            method: 'POST',
            headers: {
                'X-CSRFToken': CSRF_TOKEN,     // Required by Django
                'Content-Type': 'application/json',
            },
        });

        if (!response.ok) {
            throw new Error(`Server error: ${response.status}`);
        }

        // response.json() parses the JSON response from Django
        const data = await response.json();

        if (data.success) {
            updateCartBadge(data.cart_count);
            showToast(`${itemName} added to cart! ☕`);
        } else {
            showToast('Could not add item. Try again.', 'error');
        }
    } catch (error) {
        console.error('Add to cart error:', error);
        showToast('Something went wrong. Please try again.', 'error');
    }
}

// ─────────────────────────────────────────────
// REMOVE FROM CART
// Called from the cart page remove (×) button
// ─────────────────────────────────────────────
async function removeFromCart(itemId) {
    try {
        const response = await fetch(`/cart/remove/${itemId}/`, {
            method: 'POST',
            headers: { 'X-CSRFToken': CSRF_TOKEN },
        });

        const data = await response.json();

        if (data.success) {
            // Remove the cart item row from the DOM
            const row = document.getElementById(`cart-item-${itemId}`);
            if (row) {
                row.style.opacity = '0';
                row.style.transform = 'translateX(-20px)';
                row.style.transition = 'all 0.3s ease';
                setTimeout(() => {
                    row.remove();
                    // If no items left, reload to show empty state
                    if (document.querySelectorAll('.cart-item').length === 0) {
                        location.reload();
                    }
                }, 300);
            }
            updateCartBadge(data.cart_count);
        }
    } catch (error) {
        console.error('Remove from cart error:', error);
    }
}

// ─────────────────────────────────────────────
// UPDATE CART QUANTITY
// Called when +/- buttons are clicked on cart page
// ─────────────────────────────────────────────
async function updateCartQuantity(itemId, newQuantity) {
    if (newQuantity <= 0) {
        removeFromCart(itemId);
        return;
    }

    try {
        const response = await fetch(`/cart/update/${itemId}/`, {
            method: 'POST',
            headers: {
                'X-CSRFToken': CSRF_TOKEN,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ quantity: newQuantity }),
            // body is the data we send to Django — must be JSON string
        });

        const data = await response.json();

        if (data.success) {
            updateCartBadge(data.cart_count);
            // Update the quantity display
            const qtyDisplay = document.getElementById(`qty-${itemId}`);
            if (qtyDisplay) qtyDisplay.textContent = newQuantity;

            // We could recalculate subtotals here in JS,
            // but for simplicity we reload the cart totals from the server
            // by refetching cart data
            refreshCartTotals();
        }
    } catch (error) {
        console.error('Update cart error:', error);
    }
}

// ─────────────────────────────────────────────
// REFRESH CART TOTALS
// Fetch the current cart state and update subtotals
// ─────────────────────────────────────────────
async function refreshCartTotals() {
    // Small delay to let the server update first
    setTimeout(() => location.reload(), 200);
}

// ─────────────────────────────────────────────
// EVENT LISTENERS — Set up when DOM is ready
// ─────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', function () {

    // ── Add to Cart buttons (on menu + home pages) ──
    document.querySelectorAll('.add-to-cart-btn').forEach(btn => {
        btn.addEventListener('click', function () {
            const itemId = this.dataset.itemId;
            const itemName = this.dataset.itemName;

            // Visual feedback
            const originalText = this.textContent;
            this.textContent = '✓ Added';
            this.disabled = true;
            setTimeout(() => {
                this.textContent = originalText;
                this.disabled = false;
            }, 1500);

            addToCart(itemId, itemName);
        });
    });

    // ── Cart page: quantity buttons ──
    document.querySelectorAll('.qty-btn').forEach(btn => {
        btn.addEventListener('click', function () {
            const itemId = this.dataset.itemId;
            const action = this.dataset.action;
            const qtyDisplay = document.getElementById(`qty-${itemId}`);

            if (!qtyDisplay) return;

            let currentQty = parseInt(qtyDisplay.textContent, 10);
            const newQty = action === 'increase' ? currentQty + 1 : currentQty - 1;

            qtyDisplay.textContent = newQty > 0 ? newQty : 0;
            updateCartQuantity(itemId, newQty);
        });
    });

    // ── Cart page: remove buttons ──
    document.querySelectorAll('.cart-item__remove').forEach(btn => {
        btn.addEventListener('click', function () {
            const itemId = this.dataset.itemId;
            removeFromCart(itemId);
        });
    });

    // ── Navbar mobile toggle ──
    const toggle = document.getElementById('navToggle');
    const navLinks = document.querySelector('.navbar__links');

    if (toggle && navLinks) {
        toggle.addEventListener('click', function () {
            navLinks.classList.toggle('open');
        });
    }

    // ── Menu filter buttons ──
    const filterBtns = document.querySelectorAll('.filter-btn');
    const menuCards = document.querySelectorAll('.card--menu');

    filterBtns.forEach(btn => {
        btn.addEventListener('click', function () {
            // Update active state
            filterBtns.forEach(b => b.classList.remove('filter-btn--active'));
            this.classList.add('filter-btn--active');

            const filter = this.dataset.filter;

            menuCards.forEach(card => {
                if (filter === 'all' || card.dataset.category === filter) {
                    card.style.display = '';
                    card.style.animation = 'fadeIn 0.3s ease';
                } else {
                    card.style.display = 'none';
                }
            });
        });
    });

});

// Simple fade-in animation for filtered cards
const style = document.createElement('style');
style.textContent = `
  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(8px); }
    to   { opacity: 1; transform: translateY(0); }
  }
`;
document.head.appendChild(style);