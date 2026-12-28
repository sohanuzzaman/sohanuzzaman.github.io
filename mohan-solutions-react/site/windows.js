// Opens the booking calendar and the client videos over the page.
// Without JavaScript every link still leads to the calendar or the video itself.
(() => {
  if (!('HTMLDialogElement' in window)) return;

  const plainClick = (e) => !(e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);

  const createWindow = (className, id) => {
    const dialog = document.createElement('dialog');
    dialog.className = `window ${className}`;
    dialog.setAttribute('aria-labelledby', id);
    dialog.innerHTML =
      `<div class="window-bar"><h2 id="${id}"></h2><button type="button">Close</button></div>` +
      '<div class="window-body"><p>Loading. If nothing appears, ' +
      '<a target="_blank" rel="noopener">open it in a new tab</a>.</p></div>';
    document.body.append(dialog);

    // Every way of closing goes through history, so the back button closes the window too.
    const close = () => (history.state?.window ? history.back() : dialog.close());
    dialog.querySelector('button').addEventListener('click', close);
    dialog.addEventListener('click', (e) => e.target === dialog && close());
    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      close();
    });
    window.addEventListener('popstate', () => dialog.open && dialog.close());

    const body = dialog.querySelector('.window-body');
    return {
      dialog,
      clear: () => body.querySelector('iframe')?.remove(),
      open(title, href, src) {
        if (dialog.open) return;
        dialog.querySelector('h2').textContent = title;
        dialog.querySelector('p a').href = href;
        if (!body.querySelector('iframe')) {
          const frame = document.createElement('iframe');
          frame.title = title;
          frame.allow = 'autoplay; fullscreen';
          frame.src = src;
          const loading = dialog.querySelector('p');
          loading.hidden = false;
          frame.addEventListener('load', () => (loading.hidden = true));
          body.append(frame);
        }
        history.pushState({ window: true }, '');
        dialog.showModal();
      },
    };
  };

  const bookings = document.querySelectorAll('a[href^="https://calendly.com/"]');
  if (bookings.length) {
    const booking = createWindow('booking', 'booking-title');
    const warm = () => {
      const hint = document.createElement('link');
      hint.rel = 'preconnect';
      hint.href = 'https://calendly.com';
      document.head.append(hint);
    };
    bookings.forEach((link) => {
      link.addEventListener('pointerenter', warm, { once: true });
      link.addEventListener('click', (e) => {
        if (!plainClick(e)) return;
        e.preventDefault();
        const url = new URL(link.href);
        url.searchParams.set('embed_domain', location.hostname);
        url.searchParams.set('embed_type', 'Inline');
        url.searchParams.set('primary_color', '000070');
        booking.open('Book a call', link.href, url);
      });
    });
  }

  const videos = document.querySelectorAll('a[data-video]');
  if (videos.length) {
    const player = createWindow('player', 'player-title');
    // Removing the frame stops the sound and lets the next video load.
    player.dialog.addEventListener('close', player.clear);
    videos.forEach((link) =>
      link.addEventListener('click', (e) => {
        if (!plainClick(e)) return;
        e.preventDefault();
        const url = new URL(link.href);
        url.searchParams.set('autoPlay', 'true');
        player.dialog.dataset.shape = link.dataset.video;
        player.open(link.textContent, link.href, url);
      })
    );
  }
})();
