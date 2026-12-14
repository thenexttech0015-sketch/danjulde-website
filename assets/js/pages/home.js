if ('scrollRestoration' in history) {
      history.scrollRestoration = 'manual';
    }

    const showHeaderOnLaunch = () => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (location.hash) {
            history.replaceState(null, '', location.pathname + location.search);
          }
          window.scrollTo(0, 0);
        });
      });
    };

    window.addEventListener('load', showHeaderOnLaunch);
    window.addEventListener('pageshow', showHeaderOnLaunch);
    setTimeout(showHeaderOnLaunch, 100);

    const menuToggle = document.querySelector('.menu-toggle');
    const navLinks = document.querySelector('.nav-links');

    menuToggle.addEventListener('click', () => {
      const isOpen = navLinks.classList.toggle('open');
      menuToggle.setAttribute('aria-expanded', String(isOpen));
      menuToggle.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
    });

    navLinks.addEventListener('click', (event) => {
      if (event.target.closest('a')) {
        navLinks.classList.remove('open');
        menuToggle.setAttribute('aria-expanded', 'false');
        menuToggle.setAttribute('aria-label', 'Open navigation menu');
      }
    });

    const checkIn = document.querySelector('#check-in');
    const checkOut = document.querySelector('#check-out');
    const today = new Date().toISOString().slice(0, 10);
    checkIn.min = today;
    checkOut.min = today;
    checkIn.addEventListener('change', () => {
      checkOut.min = checkIn.value || today;
      if (checkOut.value && checkOut.value <= checkIn.value) checkOut.value = '';
    });

    document.querySelector('#booking-form').addEventListener('submit', (event) => {
      event.preventDefault();
      document.querySelector('#booking-message').textContent = 'Thanks! Your dates are ready to share. Connect this form to your email or booking system to receive enquiries.';
    });

    document.querySelector('#contact-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const status = document.querySelector('#contact-message');
      const submitButton = form.querySelector('button[type="submit"]');
      submitButton.disabled = true;
      status.textContent = 'Sending your enquiry...';

      try {
        const response = await fetch(form.action, {
          method: 'POST',
          body: new FormData(form),
          headers: { Accept: 'application/json' }
        });
        if (!response.ok) throw new Error('Form submission failed.');
        status.textContent = 'Thanks. Your enquiry was sent to the Danjulde team.';
        form.reset();
      } catch {
        status.textContent = 'We could not send your enquiry. Please try again later.';
      } finally {
        submitButton.disabled = false;
      }
    });

    const serviceImageSets = {
      'real-estate': [
        'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=80'
      ],
      travel: [
        'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80'
      ],
      accommodation: [
        'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1601918774946-25832a4be0d6?auto=format&fit=crop&w=900&q=80'
      ],
      exchange: [
        'https://images.unsplash.com/photo-1580519542036-c47de6196ba5?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=900&q=80'
      ],
      automobile: [
        'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1555215695-3004980ad54e?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=80'
      ],
      commercial: [
        'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=900&q=80'
      ]
    };

    document.querySelectorAll('.service-card[data-service]').forEach((card, cardIndex) => {
      const photo = card.querySelector('.service-photo');
      const images = [...photo.querySelectorAll('img')];
      if (images.length < 2) return;

      const set = [...serviceImageSets[card.dataset.service]];
      for (let i = set.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [set[i], set[j]] = [set[j], set[i]];
      }

      let activeIndex = 0;
      let setIndex = 0;
      window.setInterval(() => {
        const nextIndex = 1 - activeIndex;
        const nextImage = images[nextIndex];
        nextImage.alt = card.querySelector('h3').textContent + ' service';
        nextImage.onload = () => {
          nextImage.classList.add('active');
          images[activeIndex].classList.remove('active');
          activeIndex = nextIndex;
        };
        nextImage.src = set[setIndex++ % set.length];
      }, 3800 + cardIndex * 220);
    });
