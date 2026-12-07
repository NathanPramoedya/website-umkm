const DATA_URL = "data/products.json";
const catalogStatus = document.querySelector("#catalog-status");
const produkGrid = document.querySelector("#produk-dinamis");
const produkRingkasan = document.querySelector("#produk-ringkasan");
const produkUnggulan = document.querySelector("#produk-unggulan");
const tombolFilter = document.querySelectorAll("[data-filter]");

let products = [];
let activeCategory = "Semua";
let isLoaded = false; // true hanya jika fetch + validasi berhasil

function formatRupiah(nilai) {
  const angka = Number(nilai);
  if (!Number.isFinite(angka)) return "Rp 0";
  return "Rp " + Math.round(angka).toLocaleString("id-ID");
}

function getStockStatus(stock) {
  if (stock <= 0) return { label: "Habis", className: "empty" };
  if (stock <= 5) return { label: "Stok terbatas", className: "warning" };
  return { label: "Tersedia", className: "tersedia" };
}

function getFinalPrice(price, discountPercent = 0) {
  if (!Number.isFinite(discountPercent) || discountPercent <= 0) return price;
  return Math.round((price * (100 - discountPercent)) / 100);
}

function setStatus(state, message) {
  catalogStatus.className = "catalog-status produk-status";
  if (state) catalogStatus.classList.add(state);
  catalogStatus.textContent = message;
}

// Empty state dibungkus col-12 agar tidak keluar dari gutter negatif .row
function createEmptyState(message) {
  const col = document.createElement("div");
  col.className = "col-12";

  const empty = document.createElement("p");
  empty.classList.add("empty-state");
  empty.textContent = message;

  col.append(empty);
  return col;
}

function validateProducts(data) {
  if (!Array.isArray(data)) {
    throw new Error("Format JSON harus berupa array.");
  }
  data.forEach((item, index) => {
    const valid =
      item !== null && typeof item === "object" && !Array.isArray(item) &&
      (typeof item.id === "string" || typeof item.id === "number") &&
      typeof item.name === "string" && item.name.trim() !== "" &&
      typeof item.category === "string" &&
      Number.isFinite(item.price) &&
      Number.isFinite(item.stock) &&
      (item.discountPercent === undefined ||
        (Number.isFinite(item.discountPercent) &&
          item.discountPercent >= 0 && item.discountPercent <= 100));
    if (!valid) {
      throw new Error(`Data produk ke-${index + 1} tidak lengkap atau salah tipe.`);
    }
  });
  return data;
}

function createIcon(name) {
  const icon = document.createElement("i");
  icon.className = `bi bi-${name}`;
  icon.setAttribute("aria-hidden", "true");
  return icon;
}

// Kolom grid Bootstrap membungkus <article class="card"> agar semantik tetap terjaga.
function createProductCard(product) {
  const col = document.createElement("div");
  col.className = "col-12 col-md-6 col-lg-4";

  const card = document.createElement("article");
  card.className = "card card-brand h-100";
  card.dataset.id = product.id;

  const body = document.createElement("div");
  body.className = "card-body d-flex flex-column gap-2";

  if (product.featured) {
    const badge = document.createElement("span");
    badge.className = "badge text-bg-warning align-self-start";
    badge.textContent = "Unggulan";
    body.append(badge);
  }

  const title = document.createElement("h3");
  title.className = "h5 card-title mb-0";
  title.textContent = product.name;

  const category = document.createElement("p");
  category.className = "card-text category-note mb-0";
  category.textContent = `${product.category} · ${product.description ?? ""}`.trim();

  const finalPrice = getFinalPrice(product.price, product.discountPercent);

  const price = document.createElement("p");
  price.className = "price mb-0";
  price.textContent = formatRupiah(finalPrice);

  const priceParts = [price];
  if (finalPrice < product.price) {
    const priceOld = document.createElement("p");
    priceOld.className = "price-old mb-0";

    const strike = document.createElement("s");
    strike.textContent = formatRupiah(product.price);

    const tag = document.createElement("span");
    tag.className = "discount-tag";
    tag.textContent = `-${product.discountPercent}%`;

    priceOld.append(strike, " ", tag);
    priceParts.unshift(priceOld);
  }

  const stockInfo = getStockStatus(product.stock);
  const stock = document.createElement("span");
  stock.className = `stock-badge ${stockInfo.className}`;
  stock.textContent = `${stockInfo.label} (${product.stock})`;

  const actions = document.createElement("div");
  actions.className = "card-actions mt-auto pt-2 d-flex flex-wrap gap-2";

  const askLink = document.createElement("a");
  askLink.className = "btn btn-primary btn-sm";
  askLink.href = "kontak.html";
  askLink.append(createIcon("chat-dots"), " Tanya produk");
  askLink.firstChild.classList.add("me-1");

  const priceLink = document.createElement("a");
  priceLink.className = "btn btn-outline-secondary btn-sm";
  priceLink.href = "#harga-title";
  priceLink.append(createIcon("table"), " Tabel Dine In");
  priceLink.firstChild.classList.add("me-1");

  actions.append(askLink, priceLink);
  body.append(title, category, ...priceParts, stock, actions);
  card.append(body);
  col.append(card);
  return col;
}

function updateFeaturedSummary(items) {
  const featuredNames = items
    .filter((item) => item.featured)
    .map((item) => item.name);

  produkUnggulan.textContent = featuredNames.length === 0
    ? "Tidak ada produk unggulan pada daftar ini."
    : `Produk unggulan: ${featuredNames.join(", ")}.`;
}

function renderProducts(items) {
  produkGrid.replaceChildren();

  if (items.length === 0) {
    produkGrid.append(createEmptyState(
      products.length === 0
        ? "Belum ada produk yang tersedia."
        : `Belum ada produk pada kategori ${activeCategory}.`
    ));
    produkRingkasan.textContent = "0 produk ditemukan.";
    return;
  }

  items.forEach((product) => {
    produkGrid.append(createProductCard(product));
  });
  produkRingkasan.textContent = `${items.length} produk ditampilkan.`;
}

function applyFilter(category) {
  activeCategory = category;
  if (!isLoaded) return;

  const filtered = category === "Semua"
    ? products
    : products.filter((product) => product.category === category);

  renderProducts(filtered);

  if (products.length === 0) {
    setStatus("empty", "Request berhasil, tetapi data produk kosong.");
  } else if (filtered.length === 0) {
    setStatus("empty", `Belum ada produk pada kategori ${category}.`);
  } else if (category === "Semua") {
    setStatus("success", `${products.length} produk berhasil dimuat.`);
  } else {
    setStatus("success",
      `Kategori ${category}: ${filtered.length} dari ${products.length} produk ditampilkan.`);
  }
}

tombolFilter.forEach((button) => {
  button.addEventListener("click", (event) => {
    tombolFilter.forEach((item) => {
      item.classList.remove("is-active");
      item.setAttribute("aria-pressed", "false");
    });
    event.currentTarget.classList.add("is-active");
    event.currentTarget.setAttribute("aria-pressed", "true");
    applyFilter(event.currentTarget.dataset.filter ?? "Semua");
  });
});

async function loadProducts() {
  isLoaded = false;
  produkGrid.setAttribute("aria-busy", "true");
  setStatus("loading", "Memuat data produk...");
  produkRingkasan.textContent = "Menunggu data produk.";
  produkUnggulan.textContent = "Produk unggulan akan muncul setelah data dimuat.";

  try {
    const response = await fetch(DATA_URL);

    if (!response.ok) {
      throw new Error(`HTTP status ${response.status}`);
    }

    products = validateProducts(await response.json());
    isLoaded = true;

    updateFeaturedSummary(products);
    applyFilter(activeCategory);
  } catch (error) {
    products = [];
    isLoaded = false;
    produkGrid.replaceChildren();
    produkRingkasan.textContent = "Data produk gagal dimuat.";
    produkUnggulan.textContent = "-";
    // TypeError dari fetch biasanya berarti halaman dibuka lewat file:// atau jaringan terputus.
    const detail = error instanceof TypeError
      ? "tidak dapat mengambil data/products.json. Jalankan lewat server lokal (mis. Live Server) dan periksa koneksi."
      : error.message;
    setStatus("error", `Gagal memuat produk: ${detail}`);
  } finally {
    produkGrid.setAttribute("aria-busy", "false");
  }
}

if (catalogStatus && produkGrid && produkRingkasan && produkUnggulan) {
  loadProducts();
} else {
  console.warn("Elemen katalog tidak ditemukan; catalog-api.js tidak dijalankan.");
}