/* ==========================================================
   La Santiago — Interacciones y animaciones
   ========================================================== */
document.addEventListener("DOMContentLoaded", () => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    /* ---------- Modo oscuro ---------- */
    const root = document.documentElement;
    const themeToggle = document.querySelector(".theme-toggle");
    const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const getSavedTheme = () => {
        try {
            return localStorage.getItem("ls-theme");
        } catch (error) {
            return null;
        }
    };

    const applyTheme = (theme) => {
        root.dataset.theme = theme;
        if (!themeToggle) return;
        const isDark = theme === "dark";
        const label = isDark ? "Activar modo claro" : "Activar modo oscuro";
        themeToggle.setAttribute("aria-pressed", String(isDark));
        themeToggle.setAttribute("aria-label", label);
        themeToggle.title = label;
    };

    applyTheme(root.dataset.theme === "dark" ? "dark" : "light");

    let themeTimer = null;
    themeToggle?.addEventListener("click", () => {
        const next = root.dataset.theme === "dark" ? "light" : "dark";
        if (!reduceMotion) {
            root.classList.add("theme-transition");
            clearTimeout(themeTimer);
            themeTimer = setTimeout(() => root.classList.remove("theme-transition"), 450);
        }
        applyTheme(next);
        try {
            localStorage.setItem("ls-theme", next);
        } catch (error) {
            /* sin almacenamiento: el cambio dura hasta recargar */
        }
    });

    // Si la persona nunca eligió, seguir el tema del sistema
    darkQuery.addEventListener?.("change", (event) => {
        if (!getSavedTheme()) applyTheme(event.matches ? "dark" : "light");
    });

    const quickOrder = document.querySelector(".quick-order");
    if (quickOrder) {
        const updateQuickOrder = () => quickOrder.classList.toggle("is-visible", window.scrollY > 280);
        window.addEventListener("scroll", updateQuickOrder, { passive: true });
        updateQuickOrder();
    }

    /* ---------- Menú móvil ---------- */
    const menuButton = document.querySelector(".mobile-menu");
    const navigation = document.querySelector("#main-nav");

    if (menuButton && navigation) {
        const setMenu = (isOpen) => {
            navigation.classList.toggle("open", isOpen);
            menuButton.classList.toggle("is-open", isOpen);
            menuButton.setAttribute("aria-expanded", String(isOpen));
            menuButton.setAttribute("aria-label", isOpen ? "Cerrar menú" : "Abrir menú");
        };

        menuButton.addEventListener("click", () => setMenu(!navigation.classList.contains("open")));
        navigation.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => setMenu(false)));
        window.addEventListener("resize", () => {
            if (window.innerWidth > 768) setMenu(false);
        });
        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape") setMenu(false);
        });
    }

    /* ---------- Header + barra de progreso ---------- */
    const header = document.querySelector("header");
    const progress = document.querySelector(".scroll-progress");
    const parallaxItems = document.querySelectorAll("[data-parallax]");
    let ticking = false;

    const onScroll = () => {
        const y = window.scrollY;
        header?.classList.toggle("scrolled", y > 30);
        if (progress) {
            const max = document.documentElement.scrollHeight - window.innerHeight;
            progress.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
        }
        if (!reduceMotion) {
            parallaxItems.forEach((item) => {
                const factor = parseFloat(item.dataset.parallax) || 0.3;
                item.style.setProperty("--parallax", `${y * factor}px`);
            });
        }
        ticking = false;
    };

    window.addEventListener(
        "scroll",
        () => {
            if (!ticking) {
                requestAnimationFrame(onScroll);
                ticking = true;
            }
        },
        { passive: true }
    );
    onScroll();

    /* ---------- Título del héroe palabra por palabra ---------- */
    document.querySelectorAll("[data-split]").forEach((title) => {
        let index = 0;
        const splitNode = (node) => {
            [...node.childNodes].forEach((child) => {
                if (child.nodeType === Node.TEXT_NODE) {
                    const fragment = document.createDocumentFragment();
                    child.textContent.split(/(\s+)/).forEach((part) => {
                        if (!part) return;
                        if (/^\s+$/.test(part)) {
                            fragment.append(" ");
                            return;
                        }
                        const word = document.createElement("span");
                        word.className = "word";
                        const inner = document.createElement("span");
                        inner.className = "word-inner";
                        inner.style.setProperty("--i", index++);
                        inner.textContent = part;
                        word.append(inner);
                        fragment.append(word);
                    });
                    child.replaceWith(fragment);
                } else if (child.nodeType === Node.ELEMENT_NODE) {
                    splitNode(child);
                }
            });
        };
        splitNode(title);
        requestAnimationFrame(() => title.classList.add("is-split"));
    });

    /* ---------- Aparición al hacer scroll ---------- */
    const revealItems = document.querySelectorAll("[data-reveal]");
    if ("IntersectionObserver" in window && !reduceMotion) {
        const revealObserver = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    entry.target.classList.add("is-visible");
                    revealObserver.unobserve(entry.target);
                });
            },
            { threshold: 0.14, rootMargin: "0px 0px -40px 0px" }
        );
        revealItems.forEach((item) => revealObserver.observe(item));
    } else {
        revealItems.forEach((item) => item.classList.add("is-visible"));
    }

    /* ---------- Contadores ---------- */
    const counters = document.querySelectorAll("[data-count]");
    const runCounter = (el) => {
        const target = parseInt(el.dataset.count, 10);
        const prefix = el.dataset.prefix || "";
        const suffix = el.dataset.suffix || "";
        if (reduceMotion) {
            el.textContent = `${prefix}${target}${suffix}`;
            return;
        }
        const duration = 1800;
        const start = performance.now();
        const step = (now) => {
            const t = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - t, 4);
            el.textContent = `${prefix}${Math.round(target * eased)}${suffix}`;
            if (t < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    };
    if ("IntersectionObserver" in window) {
        const counterObserver = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    runCounter(entry.target);
                    counterObserver.unobserve(entry.target);
                });
            },
            { threshold: 0.6 }
        );
        counters.forEach((counter) => counterObserver.observe(counter));
    } else {
        counters.forEach(runCounter);
    }

    /* ---------- Tarjetas con inclinación 3D + brillo ---------- */
    if (canHover && !reduceMotion) {
        document.querySelectorAll("[data-tilt]").forEach((card) => {
            const max = parseFloat(card.dataset.tilt) || 10;
            let frame = null;

            card.addEventListener("pointermove", (event) => {
                const rect = card.getBoundingClientRect();
                const px = (event.clientX - rect.left) / rect.width;
                const py = (event.clientY - rect.top) / rect.height;
                cancelAnimationFrame(frame);
                frame = requestAnimationFrame(() => {
                    card.style.setProperty("--rx", `${(0.5 - py) * max}deg`);
                    card.style.setProperty("--ry", `${(px - 0.5) * max}deg`);
                    card.style.setProperty("--mx", `${px * 100}%`);
                    card.style.setProperty("--my", `${py * 100}%`);
                });
            });
            card.addEventListener("pointerenter", () => card.classList.add("is-tilting"));
            card.addEventListener("pointerleave", () => {
                cancelAnimationFrame(frame);
                card.classList.remove("is-tilting");
                card.style.setProperty("--rx", "0deg");
                card.style.setProperty("--ry", "0deg");
            });
        });

        /* Botones magnéticos */
        document.querySelectorAll(".btn").forEach((button) => {
            button.addEventListener("pointermove", (event) => {
                const rect = button.getBoundingClientRect();
                const x = event.clientX - rect.left - rect.width / 2;
                const y = event.clientY - rect.top - rect.height / 2;
                button.style.setProperty("--tx", `${x * 0.22}px`);
                button.style.setProperty("--ty", `${y * 0.3}px`);
            });
            button.addEventListener("pointerleave", () => {
                button.style.setProperty("--tx", "0px");
                button.style.setProperty("--ty", "0px");
            });
        });

        /* Luz que sigue al cursor en secciones oscuras */
        document.querySelectorAll("[data-spotlight]").forEach((zone) => {
            zone.addEventListener("pointermove", (event) => {
                const rect = zone.getBoundingClientRect();
                zone.style.setProperty("--sx", `${event.clientX - rect.left}px`);
                zone.style.setProperty("--sy", `${event.clientY - rect.top}px`);
            });
        });
    }

    /* ---------- Filtro de categorías ---------- */
    const categoryButtons = document.querySelectorAll(".categoria-btn");
    const categorySections = document.querySelectorAll(".categoria-productos");
    const indicator = document.querySelector(".categorias-indicator");
    const categoryStatus = document.querySelector("[data-category-status]");

    const moveIndicator = (button) => {
        if (!indicator || !button) return;
        indicator.style.width = `${button.offsetWidth}px`;
        indicator.style.height = `${button.offsetHeight}px`;
        indicator.style.transform = `translate(${button.offsetLeft}px, ${button.offsetTop}px)`;
    };

    if (categoryButtons.length && categorySections.length) {
        categoryButtons.forEach((button) => {
            button.addEventListener("click", () => {
                const selected = button.dataset.categoria;
                categoryButtons.forEach((item) => {
                    const active = item === button;
                    item.classList.toggle("active", active);
                    item.setAttribute("aria-pressed", String(active));
                });
                if (categoryStatus) {
                    const label = button.textContent.trim();
                    categoryStatus.textContent = selected === "todos" ? "Mostrando todas las categorías" : `Mostrando categoría ${label}`;
                }
                moveIndicator(button);

                categorySections.forEach((section) => {
                    const show = selected === "todos" || section.id === selected;
                    section.hidden = !show;
                    if (show && !reduceMotion) {
                        section.classList.remove("is-entering");
                        void section.offsetWidth;
                        section.classList.add("is-entering");
                    }
                });
            });
        });

        const activeButton = document.querySelector(".categoria-btn.active");
        requestAnimationFrame(() => moveIndicator(activeButton));
        window.addEventListener("resize", () => moveIndicator(document.querySelector(".categoria-btn.active")));
        if (document.fonts) document.fonts.ready.then(() => moveIndicator(document.querySelector(".categoria-btn.active")));
    }

    /* ---------- Imágenes: fundido al cargar y respaldo si fallan ---------- */
    document.querySelectorAll("img[data-fade]").forEach((img) => {
        const done = () => img.classList.add("is-loaded");
        if (img.complete && img.naturalWidth) done();
        else img.addEventListener("load", done, { once: true });
        img.addEventListener(
            "error",
            () => {
                img.classList.add("is-broken");
                img.closest(".media")?.classList.add("media-fallback");
            },
            { once: true }
        );
    });

    /* ---------- Carrusel de productos ---------- */
    const carousels = [];
    document.querySelectorAll("[data-carousel]").forEach((carousel) => {
        const track = carousel.querySelector(".productos-grid");
        const prevBtn = carousel.querySelector(".carousel-btn--prev");
        const nextBtn = carousel.querySelector(".carousel-btn--next");
        const slides = track ? Array.from(track.querySelectorAll(":scope > .reveal-wrap")) : [];
        if (!track || !prevBtn || !nextBtn || !slides.length) return;

        // Indicadores (puntos y barra de progreso)
        const footer = document.createElement("div");
        footer.className = "carousel-footer";

        const dotsWrap = document.createElement("div");
        dotsWrap.className = "carousel-dots";
        dotsWrap.setAttribute("role", "tablist");
        dotsWrap.setAttribute("aria-label", "Diapositivas del carrusel");

        let restartAutoplay = () => {};

        const dots = slides.map((slide, idx) => {
            const dot = document.createElement("button");
            dot.type = "button";
            dot.className = "carousel-dot";
            dot.setAttribute("aria-label", `Ir al producto ${idx + 1}`);
            dot.addEventListener("click", () => {
                track.scrollTo({
                    left: slide.offsetLeft - track.offsetLeft,
                    behavior: reduceMotion ? "auto" : "smooth",
                });
                restartAutoplay();
            });
            dotsWrap.appendChild(dot);
            return dot;
        });

        const progress = document.createElement("div");
        progress.className = "carousel-progress";
        progress.setAttribute("aria-hidden", "true");
        const progressBar = document.createElement("div");
        progressBar.className = "carousel-progress-bar";
        progress.appendChild(progressBar);

        footer.append(dotsWrap, progress);
        carousel.appendChild(footer);

        const getStep = () => {
            const firstCard = slides[0];
            if (!firstCard) return track.clientWidth * 0.8;
            const gap = parseFloat(getComputedStyle(track).gap) || 0;
            return firstCard.getBoundingClientRect().width + gap;
        };

        const updateCarousel = () => {
            const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
            const canPrev = track.scrollLeft > 4;
            const canNext = track.scrollLeft < maxScroll - 4;

            prevBtn.disabled = !canPrev;
            nextBtn.disabled = !canNext;
            carousel.dataset.canPrev = String(canPrev);
            carousel.dataset.canNext = String(canNext);

            // Progreso continuo (mínimo proporcional al ancho visible)
            const minRatio = track.scrollWidth > 0 ? Math.min(1, track.clientWidth / track.scrollWidth) : 1;
            const scrollRatio = maxScroll > 0 ? track.scrollLeft / maxScroll : 1;
            const progressVal = minRatio + (1 - minRatio) * scrollRatio;
            progressBar.style.setProperty("--progress", progressVal.toFixed(3));

            // Punto activo y efecto coverflow 3D
            const trackRect = track.getBoundingClientRect();
            const trackCenter = trackRect.left + trackRect.width / 2;
            const step = getStep() || 1;
            let activeIdx = 0;
            let bestDist = Infinity;

            slides.forEach((slide, idx) => {
                const rect = slide.getBoundingClientRect();
                const dist = Math.abs(rect.left - trackRect.left);
                if (dist < bestDist) {
                    bestDist = dist;
                    activeIdx = idx;
                }
                const pos = Math.max(-1.6, Math.min(1.6, (rect.left + rect.width / 2 - trackCenter) / step));
                slide.style.setProperty("--p", pos.toFixed(3));
                slide.style.setProperty("--ap", Math.abs(pos).toFixed(3));
            });

            dots.forEach((dot, idx) => {
                const active = idx === activeIdx;
                dot.classList.toggle("is-active", active);
                dot.setAttribute("aria-current", active ? "true" : "false");
            });
        };

        prevBtn.addEventListener("click", () => {
            track.scrollBy({ left: -getStep(), behavior: reduceMotion ? "auto" : "smooth" });
            restartAutoplay();
        });

        nextBtn.addEventListener("click", () => {
            track.scrollBy({ left: getStep(), behavior: reduceMotion ? "auto" : "smooth" });
            restartAutoplay();
        });

        // Arrastre con el mouse en escritorio
        let isDragging = false;
        let startX = 0;
        let startScroll = 0;

        track.addEventListener("pointerdown", (e) => {
            if (e.pointerType !== "mouse" || e.button !== 0) return;
            isDragging = true;
            startX = e.clientX;
            startScroll = track.scrollLeft;
            track.classList.add("is-dragging");
        });

        window.addEventListener("pointermove", (e) => {
            if (!isDragging) return;
            const dx = e.clientX - startX;
            track.scrollLeft = startScroll - dx;
        });

        const stopDrag = () => {
            if (!isDragging) return;
            isDragging = false;
            track.classList.remove("is-dragging");
            restartAutoplay();
        };

        window.addEventListener("pointerup", stopDrag);
        window.addEventListener("pointercancel", stopDrag);

        // Reproducción automática con pausa al interactuar
        let isPaused = false;
        let autoplayId = null;

        const advanceSlide = () => {
            if (reduceMotion || isPaused || isDragging || document.hidden) return;
            const parentSection = carousel.closest(".categoria-productos");
            if (parentSection && parentSection.hidden) return;

            const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
            if (maxScroll <= 4) return;

            if (track.scrollLeft >= maxScroll - 4) {
                track.scrollTo({ left: 0, behavior: "smooth" });
            } else {
                track.scrollBy({ left: getStep(), behavior: "smooth" });
            }
        };

        const startAutoplay = () => {
            if (reduceMotion || autoplayId !== null) return;
            autoplayId = window.setInterval(advanceSlide, 4000);
        };

        const stopAutoplay = () => {
            if (autoplayId === null) return;
            window.clearInterval(autoplayId);
            autoplayId = null;
        };

        restartAutoplay = () => {
            stopAutoplay();
            startAutoplay();
        };

        carousel.addEventListener("mouseenter", () => { isPaused = true; });
        carousel.addEventListener("mouseleave", () => { isPaused = false; });
        carousel.addEventListener("focusin", () => { isPaused = true; });
        carousel.addEventListener("focusout", () => { isPaused = false; });
        carousel.addEventListener("touchstart", () => { isPaused = true; }, { passive: true });
        carousel.addEventListener("touchend", () => {
            isPaused = false;
            restartAutoplay();
        }, { passive: true });

        let scrollFrame = null;
        let movingTimer = null;
        track.addEventListener(
            "scroll",
            () => {
                track.classList.add("is-moving");
                clearTimeout(movingTimer);
                movingTimer = setTimeout(() => track.classList.remove("is-moving"), 140);
                if (scrollFrame) return;
                scrollFrame = requestAnimationFrame(() => {
                    scrollFrame = null;
                    updateCarousel();
                });
            },
            { passive: true }
        );
        window.addEventListener("resize", updateCarousel);
        updateCarousel();
        startAutoplay();
        carousels.push(updateCarousel);
    });

    // Re-sincronizar carruseles al cambiar de categoría
    categoryButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            requestAnimationFrame(() => carousels.forEach((fn) => fn()));
        });
    });

    /* ---------- Año del footer ---------- */
    document.querySelectorAll("[data-year]").forEach((el) => {
        el.textContent = new Date().getFullYear();
    });
});
