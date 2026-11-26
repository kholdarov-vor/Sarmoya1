(() => {
  "use strict";

  const slides = Array.from(document.querySelectorAll(".hero-slide"));
  const dots = Array.from(document.querySelectorAll(".slider-dot"));
  const progress = document.querySelector("#slider-progress");
  const progressTrack = document.querySelector(".slider-progress");
  const dateInput = document.querySelector("#booking-date");
  const slotsContainer = document.querySelector("#time-slots");
  const summary = document.querySelector("#selected-summary");
  const paymentButton = document.querySelector("#payment-button");
  const toast = document.querySelector("#toast");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let activeSlide = 0;
  let selectedSlot = null;
  let slideTimer = 0;
  let toastTimer = 0;

  function showSlide(index) {
    activeSlide = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      const active = i === activeSlide;
      slide.classList.toggle("is-active", active);
      slide.setAttribute("aria-hidden", String(!active));
    });
    dots.forEach((dot, i) => {
      const active = i === activeSlide;
      dot.classList.toggle("is-active", active);
      dot.setAttribute("aria-current", String(active));
    });
    if (progressTrack && progress) {
      progressTrack.classList.remove("is-running");
      void progress.offsetWidth;
      if (!reducedMotion.matches) progressTrack.classList.add("is-running");
    }
  }

  function startSlider() {
    window.clearInterval(slideTimer);
    if (!reducedMotion.matches) {
      showSlide(activeSlide);
      slideTimer = window.setInterval(() => showSlide(activeSlide + 1), 3000);
    }
  }

  document.querySelector("#slider-prev").addEventListener("click", () => {
    showSlide(activeSlide - 1);
    startSlider();
  });
  document.querySelector("#slider-next").addEventListener("click", () => {
    showSlide(activeSlide + 1);
    startSlider();
  });
  dots.forEach((dot, index) => dot.addEventListener("click", () => {
    showSlide(index);
    startSlider();
  }));
  document.querySelector("#hero-slider").addEventListener("mouseenter", () => window.clearInterval(slideTimer));
  document.querySelector("#hero-slider").addEventListener("mouseleave", startSlider);
  document.querySelector("#hero-slider").addEventListener("focusin", () => window.clearInterval(slideTimer));
  document.querySelector("#hero-slider").addEventListener("focusout", startSlider);
  reducedMotion.addEventListener?.("change", startSlider);

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 3400);
  }

  function localDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  const today = new Date();
  dateInput.min = localDateString(today);
  dateInput.value = localDateString(today);

  function statusForSlot(slot, date) {
    const day = new Date(`${date}T00:00:00`).getDate();
    const hour = Number(slot.slice(0, 2));
    if ((day + hour) % 9 === 0) return "booked";
    if ((day + hour) % 7 === 0) return "pending";
    return "available";
  }

  function renderSlots() {
    const date = dateInput.value;
    selectedSlot = null;
    paymentButton.disabled = true;
    summary.textContent = "Davom etish uchun bo‘sh vaqtni tanlang.";
    slotsContainer.replaceChildren();

    for (let hour = 8; hour < 24; hour += 1) {
      const slot = `${String(hour).padStart(2, "0")}:00`;
      const status = statusForSlot(slot, date);
      const button = document.createElement("button");
      button.type = "button";
      button.className = `time-slot is-${status}`;
      button.textContent = slot;
      button.disabled = status !== "available";
      button.setAttribute("aria-label", `${slot} — ${status === "available" ? "bo‘sh" : status === "pending" ? "kutilmoqda" : "band"}`);
      if (status === "available") {
        button.addEventListener("click", () => {
          slotsContainer.querySelector(".is-selected")?.classList.remove("is-selected");
          button.classList.add("is-selected");
          selectedSlot = slot;
          const price = hour >= 18 ? "200 000" : "150 000";
          summary.innerHTML = `<strong>${date.split("-").reverse().join(".")} · ${slot}</strong> — ${price} so‘m / 1 soat`;
          paymentButton.disabled = false;
        });
      }
      slotsContainer.append(button);
    }
  }

  dateInput.addEventListener("change", () => {
    if (dateInput.value < dateInput.min) {
      dateInput.value = dateInput.min;
      showToast("Bugundan oldingi sanani tanlab bo‘lmaydi.");
    }
    renderSlots();
  });
  renderSlots();

  paymentButton.addEventListener("click", () => {
    if (!selectedSlot) return;
    const date = dateInput.value.split("-").reverse().join(".");
    showToast(`${date} kuni ${selectedSlot} vaqti tanlandi. To‘lov xizmati tez orada ulanadi.`);
    document.querySelector("#messages-empty").textContent = `${date} · ${selectedSlot} vaqti uchun band qilish so‘rovi tayyor.`;
    document.querySelector("#message-count").textContent = "1";
  });

  document.querySelector("#theme-toggle").addEventListener("click", () => {
    const isLight = document.body.classList.toggle("light-theme");
    document.querySelector("#theme-toggle .theme-icon").textContent = isLight ? "☾" : "☼";
    document.querySelector("#theme-toggle").setAttribute("aria-label", isLight ? "Tungi rejimga o‘tish" : "Kunduzgi rejimga o‘tish");
  });

  const menuButton = document.querySelector("#mobile-menu");
  const nav = document.querySelector(".main-nav");
  menuButton.addEventListener("click", () => {
    const expanded = menuButton.getAttribute("aria-expanded") !== "true";
    menuButton.setAttribute("aria-expanded", String(expanded));
    nav.classList.toggle("is-open", expanded);
  });
  nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
    nav.classList.remove("is-open");
    menuButton.setAttribute("aria-expanded", "false");
  }));

  const ownerName = document.querySelector("#owner-name");
  const ownerPhone = document.querySelector("#owner-phone");
  const editOwnerButton = document.querySelector("#edit-owner");
  let editingOwner = false;
  editOwnerButton.addEventListener("click", () => {
    if (!editingOwner) {
      editingOwner = true;
      ownerName.disabled = false;
      ownerPhone.disabled = false;
      editOwnerButton.textContent = "Saqlash";
      ownerName.focus();
      return;
    }
    if (!ownerName.value.trim() || !ownerPhone.value.trim()) {
      showToast("Ism va telefon raqamini kiriting.");
      return;
    }
    editingOwner = false;
    ownerName.disabled = true;
    ownerPhone.disabled = true;
    editOwnerButton.textContent = "Ma’lumotlarni tahrirlash";
    showToast("Stadion egasi ma’lumotlari yangilandi.");
  });

  slides.forEach(slide => {
    const source = slide.style.getPropertyValue("--slide-image").match(/url\(["']?(.*?)["']?\)/)?.[1];
    if (!source) return;
    const image = new Image();
    image.onerror = () => {
      slide.style.setProperty("--slide-image", "linear-gradient(135deg, #173323, #0b1711 55%, #294b25)");
      slide.classList.add("image-fallback");
    };
    image.src = source;
  });

  document.querySelector("#current-year").textContent = String(new Date().getFullYear());
  startSlider();
})();
