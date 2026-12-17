/**
 * FEANE: single page website controller (plain JavaScript, no libraries)
 *
 * Every feature lives in its own function. Each function first checks that its
 * elements exist and stops quietly if they do not, so one missing element can
 * never break the rest of the page.
 *
 *  1. initMenu          mobile hamburger menu
 *  2. initScrollSpy     highlights the nav link of the section you are reading
 *  3. initScrollUI      header style on scroll and the back-to-top button
 *  4. initCountdowns    live offer timers
 *  5. initMenuFilter    filter, search and sort the menu cards
 *  6. initGalleryReveal gallery tiles rise in when the gallery scrolls into view
 *  7. initLightbox      photo viewer for the portfolio
 *  8. initContactForm   live counter, live email check, no-reload submit
 *  9. initRegisterForm  no-reload submit, date minimum, spice value
 * 10. initNewsletter    footer newslette
 * r form
 * 11. initMedia         background video and music button
 */

(() => {
    "use strict";

    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* ------------------------------------------------------------------
       1. MOBILE MENU
       ------------------------------------------------------------------ */
    function initMenu() {
        const header = $(".site-header");
        const toggle = $(".menu-toggle");
        const nav = $("#site-nav");

        if (!header || !toggle || !nav) return;

        function setOpen(open) {
            nav.classList.toggle("open", open);
            toggle.classList.toggle("open", open);
            toggle.setAttribute("aria-expanded", String(open));
            toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
        }

        toggle.addEventListener("click", () => {
            setOpen(!nav.classList.contains("open"));
        });

        // Close after choosing a link
        $$("a", nav).forEach((link) => {
            link.addEventListener("click", () => setOpen(false));
        });

        // Close with Escape, or by clicking outside the header
        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape") setOpen(false);
        });

        document.addEventListener("click", (event) => {
            if (!header.contains(event.target)) setOpen(false);
        });

        // Reset when the window grows past the mobile breakpoint
        window.matchMedia("(min-width: 861px)").addEventListener("change", (event) => {
            if (event.matches) setOpen(false);
        });
    }

    /* ------------------------------------------------------------------
       2. SCROLLSPY: mark the nav link of the section in view
       ------------------------------------------------------------------ */
    function initScrollSpy() {
        const links = $$('.nav-links a[href^="#"]');
        const sections = links
            .map((link) => $(link.getAttribute("href")))
            .filter(Boolean);

        if (!links.length || !sections.length || !("IntersectionObserver" in window)) return;

        function setActive(id) {
            links.forEach((link) => {
                const isActive = link.getAttribute("href") === "#" + id;
                link.classList.toggle("active", isActive);
                if (isActive) {
                    link.setAttribute("aria-current", "true");
                } else {
                    link.removeAttribute("aria-current");
                }
            });
        }

        // A thin band across the middle of the screen decides the current section
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) setActive(entry.target.id);
                });
            },
            { rootMargin: "-45% 0px -50% 0px" }
        );

        sections.forEach((section) => observer.observe(section));
    }

    /* ------------------------------------------------------------------
       3. HEADER STYLE ON SCROLL AND BACK-TO-TOP BUTTON
       ------------------------------------------------------------------ */
    function initScrollUI() {
        const header = $(".site-header");
        const toTop = $(".to-top");

        if (!header) return;

        function update() {
            const y = window.scrollY;
            header.classList.toggle("scrolled", y > 10);
            if (toTop) toTop.classList.toggle("show", y > 600);
        }

        window.addEventListener("scroll", update, { passive: true });
        update();

        if (toTop) {
            toTop.addEventListener("click", () => {
                window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
            });
        }
    }

    /* ------------------------------------------------------------------
       4. LIVE OFFER COUNTDOWNS (data-countdown holds the seconds)
       ------------------------------------------------------------------ */
    function initCountdowns() {
        const timers = $$("[data-countdown]");

        if (!timers.length) return;

        const pad = (number) => String(number).padStart(2, "0");

        timers.forEach((timer) => {
            const total = Number(timer.dataset.countdown);

            if (!Number.isFinite(total) || total <= 0) return;

            let left = total;

            function render() {
                const hours = Math.floor(left / 3600);
                const minutes = Math.floor((left % 3600) / 60);
                const seconds = left % 60;
                timer.textContent = pad(hours) + ":" + pad(minutes) + ":" + pad(seconds);
            }

            render();

            // When an offer ends, the timer starts again from the beginning
            setInterval(() => {
                left = left > 0 ? left - 1 : total;
                render();
            }, 1000);
        });
    }

    /* ------------------------------------------------------------------
       5. MENU FILTER, SEARCH AND SORT
       ------------------------------------------------------------------ */
    function initMenuFilter() {
        const container = $("#menu-cards");
        const search = $("#menu-search");
        const sort = $("#menu-sort");
        const empty = $("#menu-empty");
        const count = $("#menu-count");
        const buttons = $$(".filter-btn");

        if (!container || !search || !sort) return;

        const cards = $$(".card", container);
        let category = "all";

        // Remember the starting order so "Featured" can restore it
        cards.forEach((card, index) => {
            card.dataset.order = String(index);
        });

        const titleOf = (card) => $("h3", card).textContent.trim();

        function applyFilters() {
            const query = search.value.trim().toLowerCase();
            let visible = 0;

            cards.forEach((card) => {
                const text = (titleOf(card) + " " + $("p", card).textContent).toLowerCase();
                const matchesCategory = category === "all" || card.dataset.category === category;
                const show = matchesCategory && text.includes(query);

                card.hidden = !show;
                if (show) visible++;
            });

            if (empty) empty.hidden = visible !== 0;

            if (count) {
                count.textContent =
                    visible === cards.length
                        ? "Showing all " + visible + " dishes"
                        : "Showing " + visible + " of " + cards.length + " dishes";
            }
        }

        function applySort() {
            const mode = sort.value;

            const sorted = [...cards].sort((a, b) => {
                if (mode === "az") return titleOf(a).localeCompare(titleOf(b));
                if (mode === "za") return titleOf(b).localeCompare(titleOf(a));
                return Number(a.dataset.order) - Number(b.dataset.order);
            });

            sorted.forEach((card) => container.appendChild(card));
        }

        buttons.forEach((button) => {
            button.addEventListener("click", () => {
                buttons.forEach((other) => {
                    const isActive = other === button;
                    other.classList.toggle("active", isActive);
                    other.setAttribute("aria-pressed", String(isActive));
                });

                category = button.dataset.category || "all";
                applyFilters();
            });
        });

        search.addEventListener("input", applyFilters);
        sort.addEventListener("change", applySort);

        applyFilters();
    }

    /* ------------------------------------------------------------------
       6. GALLERY REVEAL: the tiles rise in once, when the gallery is seen
       ------------------------------------------------------------------ */
    function initGalleryReveal() {
        const gallery = $(".gallery");

        if (!gallery) return;

        if (reducedMotion || !("IntersectionObserver" in window)) {
            gallery.classList.add("is-visible");
            return;
        }

        const observer = new IntersectionObserver(
            (entries, obs) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        gallery.classList.add("is-visible");
                        obs.disconnect();
                    }
                });
            },
            { threshold: 0.15 }
        );

        observer.observe(gallery);
    }

    /* ------------------------------------------------------------------
       7. LIGHTBOX (native <dialog>)
       ------------------------------------------------------------------ */
    function initLightbox() {
        const dialog = $("#lightbox");

        if (!dialog || typeof dialog.showModal !== "function") return;

        const image = $("img", dialog);
        const caption = $("figcaption", dialog);
        const closeButton = $(".lightbox-close", dialog);

        $$(".gallery-open").forEach((button) => {
            button.addEventListener("click", () => {
                const photo = $("img", button);
                const figure = button.closest("figure");

                image.src = photo.currentSrc || photo.src;
                image.alt = photo.alt;
                caption.textContent = figure ? $("figcaption", figure).textContent : "";

                dialog.showModal();
            });
        });

        closeButton.addEventListener("click", () => dialog.close());

        // A click on the dark backdrop (the dialog itself) also closes it
        dialog.addEventListener("click", (event) => {
            if (event.target === dialog) dialog.close();
        });
    }

    /* ------------------------------------------------------------------
       8. CONTACT FORM: live counter, live email check, submit without reload
       */

 function initContactForm() {
    const form = $("#contact-form");
    const name = $("#contact-name");
    const email = $("#contact-email");
    const emailHint = $("#email-hint");
    const message = $("#contact-message");
    const counter = $("#char-count");
    const status = $("#form-message");

     if (!form || !name || !email || !message) return;

     const max = Number(message.getAttribute("maxlength")) || 300;

    // Update character counter
     function updateCounter() {
        const left = max - message.value.length;

        if (counter) {
            counter.textContent = left + " characters left";
            counter.classList.toggle("warning", left < 30);
        }
        }

    // Check email format
     function checkEmail() {
        if (!emailHint) return;

        if (email.value.trim() === "") {
            emailHint.textContent = "";
            emailHint.className = "hint";
        } else if (email.validity.valid) {
            emailHint.textContent = "Looks good";
            emailHint.className = "hint valid";
        } else {
            emailHint.textContent = "Enter a valid email address";
            emailHint.className = "hint invalid";
        }
     }

     message.addEventListener("input", updateCounter);
     email.addEventListener("input", checkEmail);

    // Send contact form to backend
     form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const data = {
            name: name.value.trim(),
            email: email.value.trim(),
            message: message.value.trim()
        };

        if (status) {
            status.textContent = "Sending your message...";
            status.classList.remove("success");
        }

        try {
            const response = await fetch("/api/messages", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || "Message could not be sent.");
            }

            // Clear form after successful submission
            form.reset();

            // Show success message
            if (status) {
                status.textContent = result.message;
                status.classList.add("success");
            }

            updateCounter();
            checkEmail();

            // Remove success message after 6 seconds
            setTimeout(() => {
                if (status) {
                    status.textContent = "";
                    status.classList.remove("success");
                }
            }, 6000);

        } catch (error) {
            console.error("Contact form error:", error);

            if (status) {
                status.textContent = error.message;
                status.classList.remove("success");
            }
        }
      }  );

     updateCounter();
     checkEmail();
    }

    
   


/* ------------------------------------------------------------------
   9. SIGN UP, LOGIN AND BOOKING
   ------------------------------------------------------------------ */

function initRegisterForm() {
    const signupForm = $("#signup-form");
    const loginForm = $("#login-form");
    const bookingForm = $("#booking-form");

    const signupStatus = $("#signup-message");
    const loginStatus = $("#login-message");
    const bookingStatus = $("#reg-message");

    const bookingNote = $("#booking-login-note");

    const date = $("#date");
    const time = $("#time");
    const guests = $("#guests");
    const requests = $("#requests");

    // Retrieve the saved login token
    const getToken = () => localStorage.getItem("feaneToken");

    // Display a message
    function showMessage(element, message, success = false) {
        if (!element) return;

        element.textContent = message;
        element.classList.toggle("success", success);
    }

    // Update booking access when a booking form exists
    function updateBookingAccess() {
        if (!bookingForm) return;

        const loggedIn = Boolean(getToken());

        bookingForm.hidden = !loggedIn;

        if (bookingNote) {
            bookingNote.textContent = loggedIn
                ? "You are logged in. You can now book a table."
                : "Please log in before making a booking.";
        }
    }

    // Set today's date as the minimum booking date
    if (date) {
        const now = new Date();
        const local = new Date(
            now.getTime() - now.getTimezoneOffset() * 60000
        );

        date.min = local.toISOString().slice(0, 10);
    }

    // 1. CREATE ACCOUNT
    if (signupForm) {
        signupForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            const data = {
                fullname: $("#fullname", signupForm).value.trim(),
                email: $("#signup-email", signupForm).value.trim(),
                password: $("#signup-password", signupForm).value
            };

            showMessage(signupStatus, "Creating your account...");

            try {
                const response = await fetch("/api/auth/register", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(data)
                });

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(result.error || "Registration failed.");
                }

                signupForm.reset();

                showMessage(
                    signupStatus,
                    "Account created successfully! Please log in.",
                    true
                );

            } catch (error) {
                console.error("Registration error:", error);
                showMessage(signupStatus, error.message);
            }
        });
    }

    // 2. LOGIN
    if (loginForm) {
        loginForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            const data = {
                email: $("#login-email", loginForm).value.trim(),
                password: $("#login-password", loginForm).value
            };

            showMessage(loginStatus, "Logging in...");

            try {
                const response = await fetch("/api/auth/login", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(data)
                });

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(result.error || "Login failed.");
                }

                if (!result.token) {
                    throw new Error("Login succeeded but no token was received.");
                }

                // Save the JWT token
                localStorage.setItem("feaneToken", result.token);

                // Verify that the browser saved it
                if (!getToken()) {
                    throw new Error("Could not save login token in browser storage.");
                }

                loginForm.reset();

                showMessage(
                    loginStatus,
                    "Welcome, " + (result.user?.fullname || "you") + "! You are logged in.",
                    true
                );

                updateBookingAccess();

                console.log("Login successful. Token saved.");

            } catch (error) {
                console.error("Login error:", error);
                showMessage(loginStatus, error.message);
            }
        });
    }

    // 3. BOOK A TABLE
    if (bookingForm) {
        bookingForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            const token = getToken();

            if (!token) {
                updateBookingAccess();
                showMessage(bookingStatus, "Please log in before booking.");
                return;
            }

            const data = {
                date: date?.value || "",
                time: time?.value || "",
                guests: Number(guests?.value),
                dining: $('input[name="dining"]:checked', bookingForm)?.value || "",
                requests: requests?.value.trim() || ""
            };

            showMessage(bookingStatus, "Submitting your booking...");

            try {
                const response = await fetch("/api/bookings", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": "Bearer " + token
                    },
                    body: JSON.stringify(data)
                });

                const result = await response.json();

                // A 401 means the token is invalid or expired
                if (response.status === 401) {
                    localStorage.removeItem("feaneToken");
                    updateBookingAccess();

                    throw new Error(
                        "Your login session has expired. Please log in again."
                    );
                }

                if (!response.ok) {
                    throw new Error(result.error || "Booking failed.");
                }

                bookingForm.reset();

                showMessage(
                    bookingStatus,
                    result.message || "Booking submitted successfully!",
                    true
                );

            } catch (error) {
                console.error("Booking error:", error);
                showMessage(bookingStatus, error.message);
            }
        });
    }

    // Check existing login status
    updateBookingAccess();
}


    /* ------------------------------------------------------------------
       10. FOOTER NEWSLETTER
       ------------------------------------------------------------------ */
    function initNewsletter() {
        const form = $("#newsletter-form");
        const email = $("#newsletter-email");
        const status = $("#newsletter-message");

        if (!form || !email || !status) return;

        form.addEventListener("submit", (event) => {
            event.preventDefault();

            status.textContent = "Thanks. " + email.value + " is subscribed.";
            status.classList.add("success");
            form.reset();

            setTimeout(() => {
                status.textContent = "";
                status.classList.remove("success");
            }, 6000);
        });
    }

    /* ------------------------------------------------------------------
       11. BACKGROUND VIDEO AND MUSIC BUTTON
       ------------------------------------------------------------------ */
    function initMedia() {
        const video = $(".bg-video");
        const audio = $("#bg-audio");
        const button = $("#sound-btn");

        if (video) {
            // Respect reduced-motion settings, and save battery when the tab is hidden
            if (reducedMotion) {
                video.removeAttribute("autoplay");
                video.pause();
            }

            document.addEventListener("visibilitychange", () => {
                if (document.hidden) {
                    video.pause();
                } else if (!reducedMotion) {
                    video.play().catch(() => {});
                }
            });
        }

        if (!audio || !button) return;

        const label = $(".sound-label", button);

        audio.volume = 0.6;

        function setPlaying(isPlaying) {
            button.classList.toggle("playing", isPlaying);
            button.setAttribute("aria-pressed", String(isPlaying));
            if (label) label.textContent = isPlaying ? "Pause music" : "Play music";
        }

        // Browsers only allow sound after a click, so the visitor starts it
        button.addEventListener("click", async () => {
            if (audio.paused) {
                try {
                    await audio.play();
                    setPlaying(true);
                } catch (error) {
                    setPlaying(false);
                }
            } else {
                audio.pause();
                setPlaying(false);
            }
        });
    }

    /* ------------------------------------------------------------------
       START
       ------------------------------------------------------------------ */
    document.addEventListener("DOMContentLoaded", () => {
        const year = $("#year");
        if (year) year.textContent = String(new Date().getFullYear());

        initMenu();
        initScrollSpy();
        initScrollUI();
        initCountdowns();
        initMenuFilter();
        initGalleryReveal();
        initLightbox();
        initContactForm();
        initRegisterForm();
        initNewsletter();
        initMedia();
    });
})();
