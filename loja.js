(() => {
  const year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  document.querySelectorAll('[data-carousel][data-direction]').forEach((button) => {
    button.addEventListener('click', () => {
      const carouselId = button.dataset.carousel;
      const direction = Number(button.dataset.direction);
      const carousel = document.getElementById(carouselId);
      if (!carousel || !Number.isFinite(direction)) return;

      const firstCard = carousel.querySelector('.game-card');
      const gap = Number.parseFloat(getComputedStyle(carousel).columnGap) || 0;
      const distance = firstCard ? firstCard.getBoundingClientRect().width + gap : carousel.clientWidth * 0.8;
      carousel.scrollBy({ left: direction * distance, behavior: 'smooth' });
    });
  });
})();
