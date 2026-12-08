const grid = document.querySelector("#product-grid");
const searchInputs = [...document.querySelectorAll(".search-input")];
const favoritesKey = "jos-boutique-favorites";
const legacyFavoritesKey = "fable-and-form-favorites";
const sizeDialog = document.querySelector("#size-dialog");
const checkoutDialog = document.querySelector("#checkout-dialog");
let products = [];
let cart = { items: [], itemCount: 0, subtotalCents: 0, shippingCents: 0, totalCents: 0 };
let favorites = loadFavorites();
let activeCategory = "All dresses";
let selectedProduct = null;
let selectedSize = null;
let toastTimeout;

function loadFavorites() {
	try {
		const previousFavorites = localStorage.getItem(legacyFavoritesKey);
		const saved = JSON.parse(localStorage.getItem(favoritesKey) || previousFavorites || "[]");
		if (previousFavorites && !localStorage.getItem(favoritesKey)) localStorage.setItem(favoritesKey, JSON.stringify(saved));
		return new Set(saved.filter(Number.isSafeInteger));
	} catch {
		return new Set();
	}
}

function escapeHtml(value) {
	const replacements = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
	return String(value).replace(/[&<>"']/g, character => replacements[character]);
}

function imageUrl(image, width, quality) {
	if (/^\d+$/.test(image)) {
		return `https://images.pexels.com/photos/${image}/pexels-photo-${image}.jpeg?auto=compress&cs=tinysrgb&w=${width}&q=${quality}`;
	}
	return `https://images.unsplash.com/${image}?auto=format&fit=crop&w=${width}&q=${quality}`;
}

const money = cents => new Intl.NumberFormat("en-IN", {
	style: "currency",
	currency: "INR",
	minimumFractionDigits: 0,
	maximumFractionDigits: 2
}).format(cents / 100);

async function requestApi(route, options = {}) {
	const response = await fetch(`/api${route}`, {
		method: options.method || "GET",
		headers: options.body ? { "Content-Type": "application/json" } : {},
		body: options.body ? JSON.stringify(options.body) : undefined
	});
	const result = response.status === 204 ? null : await response.json();
	if (!response.ok) throw new Error(result?.error || "Something went wrong. Please try again.");
	return result;
}

function visibleProducts() {
	const query = searchInputs[0].value.trim().toLowerCase();
	let shown = products.filter(product => {
		const categoryMatches = activeCategory === "All dresses" || product.category === activeCategory || (activeCategory === "Last pieces" && product.lastPiece);
		const searchMatches = !query || `${product.name} ${product.color} ${product.category}`.toLowerCase().includes(query);
		return categoryMatches && searchMatches;
	});
	const sort = document.querySelector("#sort-select").value;
	if (sort === "price-asc") shown.sort((a, b) => a.priceCents - b.priceCents);
	if (sort === "price-desc") shown.sort((a, b) => b.priceCents - a.priceCents);
	if (sort === "name") shown.sort((a, b) => a.name.localeCompare(b.name));
	return shown;
}

function renderProducts() {
	const shown = visibleProducts();
	document.querySelector(".result-count").textContent = `${shown.length} ${shown.length === 1 ? "piece" : "pieces"}`;
	if (!shown.length) {
		grid.innerHTML = '<div class="empty-state"><h3>No styles found</h3><p>Try another search or browse the full collection.</p></div>';
		return;
	}
	grid.innerHTML = shown.map((product, index) => `
		<article class="product-card" style="animation-delay:${Math.min(index * 45, 270)}ms">
			<div class="product-image-wrap">
				<img class="product-image" src="${escapeHtml(imageUrl(product.image, 760, 80))}" alt="${escapeHtml(product.name)} in ${escapeHtml(product.color)}" style="object-position:${escapeHtml(product.imagePosition)}" loading="lazy">
				${product.label ? `<span class="product-label">${escapeHtml(product.label)}</span>` : ""}
				<button class="favorite-button ${favorites.has(product.id) ? "is-favorite" : ""}" type="button" data-favorite="${product.id}" aria-label="${favorites.has(product.id) ? "Remove from" : "Add to"} favorites" aria-pressed="${favorites.has(product.id)}">
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.7c0 4.1-8.8 10-8.8 10s-8.8-5.9-8.8-10a4.6 4.6 0 0 1 8.8-1.8 4.6 4.6 0 0 1 8.8 1.8Z"></path></svg>
				</button>
			</div>
			<div class="product-info">
				<div class="product-name-line"><span class="product-name">${escapeHtml(product.name)}</span><span class="product-price">${money(product.priceCents)}</span></div>
				<div class="product-detail">${escapeHtml(product.color)}</div>
				<div class="swatches" aria-label="Color: ${escapeHtml(product.color)}"><span class="swatch" style="background:${escapeHtml(product.colorHex)}"></span></div>
				<button class="quick-add" type="button" data-add="${product.id}">Choose a size</button>
			</div>
		</article>`).join("");
}

function setCategory(category) {
	activeCategory = category;
	document.querySelectorAll(".filter-button").forEach(button => button.classList.toggle("active", button.dataset.category === category));
	document.querySelectorAll(".header-links a").forEach(link => {
		if (link.dataset.category) link.setAttribute("aria-current", link.dataset.category === category ? "page" : "false");
	});
	const selectedFilter = [...document.querySelectorAll(".filter-button")].find(button => button.dataset.category === category);
	selectedFilter?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
	renderProducts();
	if (window.matchMedia("(max-width: 640px)").matches) grid.scrollIntoView({ block: "start", behavior: "smooth" });
}

function showToast(message) {
	const toast = document.querySelector(".toast");
	toast.textContent = message;
	toast.classList.add("show");
	clearTimeout(toastTimeout);
	toastTimeout = setTimeout(() => toast.classList.remove("show"), 2600);
}

function renderBag() {
	document.querySelector(".bag-count").textContent = cart.itemCount;
	document.querySelector(".bag-count-text").textContent = `(${cart.itemCount})`;
	document.querySelector("#bag-subtotal").textContent = money(cart.subtotalCents);
	document.querySelector("#bag-shipping").textContent = cart.shippingCents ? money(cart.shippingCents) : cart.itemCount ? "Free" : money(0);
	document.querySelector("#bag-total").textContent = money(cart.totalCents);
	document.querySelector(".checkout-button").disabled = cart.itemCount === 0;
	document.querySelector("#bag-items").innerHTML = cart.items.length ? cart.items.map(item => `
		<div class="bag-row">
			<img src="${escapeHtml(imageUrl(item.image, 220, 75))}" alt="" loading="lazy">
			<div><p class="bag-product-name">${escapeHtml(item.name)}</p><div class="bag-product-size">Size ${escapeHtml(item.size)} · ${escapeHtml(item.color)}</div><div class="bag-product-price">${money(item.priceCents)}</div>
				<div class="quantity-control"><button type="button" data-quantity="-1" data-product-id="${item.productId}" data-size="${escapeHtml(item.size)}" aria-label="Decrease quantity">−</button><span>${item.quantity}</span><button type="button" data-quantity="1" data-product-id="${item.productId}" data-size="${escapeHtml(item.size)}" aria-label="Increase quantity" ${item.quantity >= Math.min(item.stock, 10) ? "disabled" : ""}>+</button></div>
			</div>
			<button class="remove-button" type="button" data-remove="${item.productId}" data-size="${escapeHtml(item.size)}">Remove</button>
		</div>`).join("") : '<div class="bag-empty">Your bag is waiting for something lovely.</div>';
}

async function refreshCart() {
	cart = (await requestApi("/cart")).cart;
	renderBag();
}

function openBag() {
	const overlay = document.querySelector("#bag-overlay");
	overlay.classList.add("open");
	overlay.setAttribute("aria-hidden", "false");
	document.body.classList.add("lock-scroll");
	document.querySelector(".bag-close").focus();
}

function closeBag() {
	document.querySelector("#bag-overlay").classList.remove("open");
	document.querySelector("#bag-overlay").setAttribute("aria-hidden", "true");
	document.body.classList.remove("lock-scroll");
}

function openSizeDialog(product) {
	selectedProduct = product;
	selectedSize = null;
	document.querySelector("#dialog-product-name").textContent = `${product.name} · ${money(product.priceCents)}`;
	document.querySelector(".size-error").textContent = "";
	document.querySelector(".size-options").innerHTML = product.sizes.map(({ size, inStock }) => `
		<button class="size-option" type="button" data-size="${escapeHtml(size)}" aria-label="Size ${escapeHtml(size)}${inStock ? "" : ", out of stock"}" ${inStock ? "" : "disabled"}>${escapeHtml(size)}</button>`).join("");
	sizeDialog.showModal();
}

async function changeQuantity(productId, size, delta) {
	const item = cart.items.find(entry => entry.productId === productId && entry.size === size);
	if (!item) return;
	try {
		cart = (await requestApi("/cart/items", {
			method: "PATCH",
			body: { productId, size, quantity: item.quantity + delta }
		})).cart;
		renderBag();
	} catch (error) {
		showToast(error.message);
	}
}

function openCheckout() {
	closeBag();
	document.querySelector("#checkout-form").hidden = false;
	document.querySelector("#checkout-success").hidden = true;
	document.querySelector(".checkout-error").textContent = "";
	checkoutDialog.showModal();
}

document.querySelectorAll(".filter-button").forEach(button => button.addEventListener("click", () => setCategory(button.dataset.category)));
document.querySelectorAll(".header-links a").forEach(link => link.addEventListener("click", () => setCategory(link.dataset.category)));
document.querySelectorAll("[data-shop-category]").forEach(link => link.addEventListener("click", () => setCategory(link.dataset.shopCategory)));
searchInputs.forEach(input => input.addEventListener("input", () => {
	searchInputs.forEach(other => { if (other !== input) other.value = input.value; });
	renderProducts();
}));
document.querySelector("#sort-select").addEventListener("change", renderProducts);

grid.addEventListener("click", event => {
	const favoriteButton = event.target.closest("[data-favorite]");
	if (favoriteButton) {
		const id = Number(favoriteButton.dataset.favorite);
		favorites.has(id) ? favorites.delete(id) : favorites.add(id);
		localStorage.setItem(favoritesKey, JSON.stringify([...favorites]));
		renderProducts();
		return;
	}
	const addButton = event.target.closest("[data-add]");
	if (addButton) {
		const product = products.find(item => item.id === Number(addButton.dataset.add));
		if (product) openSizeDialog(product);
	}
});

document.querySelector(".size-options").addEventListener("click", event => {
	const option = event.target.closest("[data-size]");
	if (!option || option.disabled) return;
	selectedSize = option.dataset.size;
	document.querySelectorAll(".size-option").forEach(button => button.classList.toggle("selected", button === option));
	document.querySelector(".size-error").textContent = "";
});
document.querySelector(".size-close").addEventListener("click", () => sizeDialog.close());
document.querySelector(".dialog-add").addEventListener("click", async () => {
	if (!selectedSize || !selectedProduct) {
		document.querySelector(".size-error").textContent = "Choose a size to continue.";
		return;
	}
	const button = document.querySelector(".dialog-add");
	button.disabled = true;
	try {
		cart = (await requestApi("/cart/items", {
			method: "POST",
			body: { productId: selectedProduct.id, size: selectedSize, quantity: 1 }
		})).cart;
		renderBag();
		sizeDialog.close();
		showToast(`${selectedProduct.name}, size ${selectedSize}, added to your bag.`);
	} catch (error) {
		document.querySelector(".size-error").textContent = error.message;
	} finally {
		button.disabled = false;
	}
});

document.querySelector(".bag-open").addEventListener("click", openBag);
document.querySelector(".bag-close").addEventListener("click", closeBag);
document.querySelector("#bag-overlay").addEventListener("click", event => { if (event.target.id === "bag-overlay") closeBag(); });
document.querySelector("#bag-items").addEventListener("click", event => {
	const quantityButton = event.target.closest("[data-quantity]");
	if (quantityButton) {
		changeQuantity(Number(quantityButton.dataset.productId), quantityButton.dataset.size, Number(quantityButton.dataset.quantity));
		return;
	}
	const removeButton = event.target.closest("[data-remove]");
	if (removeButton) {
		requestApi(`/cart/items/${removeButton.dataset.remove}/${encodeURIComponent(removeButton.dataset.size)}`, { method: "DELETE" })
			.then(result => { cart = result.cart; renderBag(); })
			.catch(error => showToast(error.message));
	}
});

document.querySelector(".checkout-button").addEventListener("click", openCheckout);
document.querySelector(".checkout-close").addEventListener("click", () => checkoutDialog.close());
document.querySelector("#checkout-form").addEventListener("submit", async event => {
	event.preventDefault();
	const form = event.currentTarget;
	const submit = form.querySelector("[type=submit]");
	submit.disabled = true;
	document.querySelector(".checkout-error").textContent = "";
	try {
		const result = await requestApi("/checkout", { method: "POST", body: Object.fromEntries(new FormData(form)) });
		document.querySelector("#order-reference").textContent = result.order.reference;
		form.hidden = true;
		document.querySelector("#checkout-success").hidden = false;
		await refreshCart();
	} catch (error) {
		document.querySelector(".checkout-error").textContent = error.message;
	} finally {
		submit.disabled = false;
	}
});
document.querySelector(".checkout-done").addEventListener("click", () => {
	checkoutDialog.close();
	document.querySelector("#checkout-form").reset();
});
checkoutDialog.addEventListener("close", () => document.body.classList.remove("lock-scroll"));
document.addEventListener("keydown", event => { if (event.key === "Escape") closeBag(); });

async function initializeStore() {
	try {
		products = (await requestApi("/products")).products;
		renderProducts();
		await refreshCart();
	} catch (error) {
		grid.innerHTML = '<div class="empty-state"><h3>We could not load the shop</h3><p>Please refresh the page and try again.</p></div>';
		showToast(error.message);
	}
}

initializeStore();