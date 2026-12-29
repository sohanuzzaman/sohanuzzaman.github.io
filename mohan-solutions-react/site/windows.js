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
      '<div class="window-body"><div class="loading" role="status"><span class="spinner"></span>' +
      '<p>Loading…</p><p>If nothing appears, ' +
      '<a target="_blank" rel="noopener">open it in a new tab</a>.</p></div></div>';
    document.body.append(dialog);

    // The back button closes the window, because opening it adds a history entry.
    window.addEventListener('popstate', () => {
      if (dialog.open && !history.state?.window) dialog.close();
    });

    // Close, Escape and a click outside close it at once, and then remove that entry.
    // The calendar adds entries of its own, so history.back() might only undo a step inside it.
    let pageKey;
    dialog.querySelector('button').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => e.target === dialog && dialog.close());
    dialog.addEventListener('close', () => {
      if (!history.state?.window) return;
      if (pageKey) navigation.traverseTo(pageKey);
      else history.back();
    });

    const body = dialog.querySelector('.window-body');
    const loading = dialog.querySelector('.loading');
    return {
      dialog,
      clear: () => body.querySelector('iframe')?.remove(),
      // whenReady(frame, done) calls done once the frame has something to show.
      open(title, href, src, whenReady) {
        if (dialog.open) return;
        dialog.querySelector('h2').textContent = title;
        loading.querySelector('a').href = href;
        if (!body.querySelector('iframe')) {
          const frame = document.createElement('iframe');
          frame.title = title;
          frame.allow = 'autoplay; fullscreen';
          frame.src = src;
          loading.hidden = false;
          whenReady(frame, () => {
            if (frame.isConnected) loading.hidden = true;
          });
          body.append(frame);
        }
        pageKey = window.navigation?.currentEntry?.key;
        history.pushState({ window: true }, '');
        dialog.showModal();
      },
    };
  };

  const onLoad = (frame, done) => frame.addEventListener('load', done);

  // Calendly's page loads empty and draws the calendar seconds later, then sends this message.
  // If the message never comes, show whatever is there.
  const onCalendar = (frame, done) => {
    window.addEventListener('message', (e) => {
      if (e.source === frame.contentWindow && e.data?.event === 'calendly.event_type_viewed') done();
    });
    frame.addEventListener('load', () => setTimeout(done, 15000), { once: true });
  };

  const bookings = document.querySelectorAll('a[href^="https://calendly.com/"]');
  if (bookings.length) {
    const booking = createWindow('booking', 'booking-title');
    // Matches the colours in style.css. The attribute comes from theme.js.
    const isDark = () => {
      const { appearance } = document.documentElement.dataset;
      return appearance === 'auto' ? matchMedia('(prefers-color-scheme: dark)').matches : appearance === 'dark';
    };
    let drawnDark;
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
        const dark = isDark();
        // A calendar kept from an earlier opening has the colours of that time.
        if (dark !== drawnDark) booking.clear();
        drawnDark = dark;
        if (dark) {
          url.searchParams.set('background_color', '11131a');
          url.searchParams.set('text_color', 'e4e2dc');
        }
        // Calendly puts its details beside the calendar only in a wide window. In a narrower one
        // they would push the calendar out of view, so leave them out. Matches .booking in style.css.
        if (!matchMedia('(min-width: 71.5rem)').matches) url.searchParams.set('hide_event_type_details', '1');
        url.searchParams.set('embed_domain', location.hostname);
        url.searchParams.set('embed_type', 'Inline');
        url.searchParams.set('primary_color', dark ? '6f88ff' : '000070');
        booking.open('Book a call', link.href, url, onCalendar);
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
        player.open(link.textContent, link.href, url, onLoad);
      })
    );
  }
})();
