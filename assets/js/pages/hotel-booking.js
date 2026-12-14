    const arrival = document.querySelector('#arrival');
    const departure = document.querySelector('#departure');
    const today = new Date().toISOString().slice(0, 10);
    arrival.min = today;
    departure.min = today;
    arrival.addEventListener('change', () => {
      departure.min = arrival.value || today;
      if (departure.value && departure.value <= arrival.value) departure.value = '';
    });
    document.querySelector('#reservation-form').addEventListener('submit', (event) => {
      event.preventDefault();
      document.querySelector('#reservation-message').textContent = 'Enquiry details entered. Connect this form to a booking service or email to receive requests.';
    });
