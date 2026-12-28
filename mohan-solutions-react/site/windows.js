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
      clear: () => body.querySelector('iframe, video')?.remove(),
      // fill(body, done) adds the content, and calls done once it has something to show.
      open(title, href, fill) {
        if (dialog.open) return;
        dialog.querySelector('h2').textContent = title;
        loading.querySelector('a').href = href;
        pageKey = window.navigation?.currentEntry?.key;
        history.pushState({ window: true }, '');
        dialog.showModal();
        if (body.querySelector('iframe, video')) return;
        loading.hidden = false;
        fill(body, (content) => {
          if (content.isConnected) loading.hidden = true;
        });
      },
    };
  };

  const addFrame = (body, title, src) => {
    const frame = document.createElement('iframe');
    frame.title = title;
    frame.allow = 'autoplay; fullscreen';
    frame.src = src;
    body.append(frame);
    return frame;
  };

  // Safari only plays sound if play() runs in this page during the tap, so a player in a frame
  // needs a second tap. Where the browser can play Wistia's stream itself, use a plain video.
  // Anywhere else, or if the stream fails, use Wistia's own player.
  const addVideo = (body, title, src, done) => {
    const useFrame = () => {
      const frame = addFrame(body, title, src);
      frame.addEventListener('load', () => done(frame));
    };
    const video = document.createElement('video');
    if (!video.canPlayType('application/vnd.apple.mpegurl')) return useFrame();
    const id = src.pathname.split('/').pop();
    video.controls = true;
    video.playsInline = true;
    video.setAttribute('aria-label', title);
    video.addEventListener('playing', () => done(video));
    video.addEventListener('error', () => {
      if (!video.isConnected) return;
      video.remove();
      useFrame();
    });
    video.src = `https://fast.wistia.com/embed/medias/${id}.m3u8`;
    body.append(video);
    // If the browser still refuses, show the video's own play button.
    video.play().catch((e) => e.name === 'NotAllowedError' && done(video));
  };

  // Calendly's page loads empty and draws the calendar seconds later, then sends this message.
  // If the message never comes, show whatever is there.
  const addCalendar = (body, title, src, done) => {
    const frame = addFrame(body, title, src);
    window.addEventListener('message', (e) => {
      if (e.source === frame.contentWindow && e.data?.event === 'calendly.event_type_viewed') done(frame);
    });
    frame.addEventListener('load', () => setTimeout(() => done(frame), 15000), { once: true });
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
        // Calendly puts its details beside the calendar only in a wide window. In a narrower one
        // they would push the calendar out of view, so leave them out. Matches .booking in style.css.
        if (!matchMedia('(min-width: 71.5rem)').matches) url.searchParams.set('hide_event_type_details', '1');
        url.searchParams.set('embed_domain', location.hostname);
        url.searchParams.set('embed_type', 'Inline');
        url.searchParams.set('primary_color', '000070');
        booking.open('Book a call', link.href, (body, done) =>
          addCalendar(body, 'Book a call', url, done)
        );
      });
    });
  }

  const videos = document.querySelectorAll('a[data-video]');
  if (videos.length) {
    const player = createWindow('player', 'player-title');
    // Removing the video stops the sound and lets the next video load.
    player.dialog.addEventListener('close', player.clear);
    videos.forEach((link) =>
      link.addEventListener('click', (e) => {
        if (!plainClick(e)) return;
        e.preventDefault();
        const url = new URL(link.href);
        url.searchParams.set('autoPlay', 'true');
        player.dialog.dataset.shape = link.dataset.video;
        player.open(link.textContent, link.href, (body, done) =>
          addVideo(body, link.textContent, url, done)
        );
      })
    );
  }
})();
