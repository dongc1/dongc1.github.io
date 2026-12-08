(() => {
  function createYouTubePlayer(url, demoTitle) {
    const frame = document.createElement('iframe');
    frame.title = `${demoTitle} video player`;
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(url.searchParams.get('v'))}?autoplay=1&rel=0`;
    return frame;
  }

  let playingInlineVideo;

  function closeInlineVideo(returnFocus = false) {
    if (!playingInlineVideo) return;
    const { frame, poster } = playingInlineVideo;
    frame.replaceWith(poster);
    playingInlineVideo = null;
    if (returnFocus) poster.focus({ preventScroll: true });
  }

  document.querySelectorAll('figure.inline-video').forEach(figure => {
    const poster = figure.querySelector('.media-link');
    poster.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      closeInlineVideo();
      const gallery = figure.closest('.hope-gallery');
      if (gallery && (figure.offsetLeft < gallery.scrollLeft || figure.offsetLeft + figure.offsetWidth > gallery.scrollLeft + gallery.clientWidth)) {
        gallery.scrollLeft = figure.offsetLeft;
      }
      const frame = createYouTubePlayer(new URL(poster.href), figure.querySelector('.inline-video-title').textContent);
      poster.replaceWith(frame);
      playingInlineVideo = { frame, poster };
      frame.focus({ preventScroll: true });
    });
    figure.querySelector('.inline-video-close').addEventListener('click', () => closeInlineVideo(true));
  });

  document.querySelectorAll('.drone-video-track').forEach(track => {
    const slides = Array.from(track.children);
    const counter = track.closest('.drone-column').querySelector('.drone-video-count');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let index = 0;
    let settleTimer;

    function selectSlide(next) {
      if (slides[index] !== slides[next] && slides[index].contains(document.activeElement)) {
        track.focus({ preventScroll: true });
      }
      if (playingInlineVideo && track.contains(playingInlineVideo.frame) && !slides[next].contains(playingInlineVideo.frame)) {
        closeInlineVideo();
      }
      index = next;
      slides.forEach((slide, i) => { slide.inert = i !== index; });
      counter.textContent = (index + 1) + ' / ' + slides.length;
    }

    function showSlide(next, animate = true) {
      selectSlide(Math.max(0, Math.min(next, slides.length - 1)));
      track.scrollTo({ left: slides[index].offsetLeft, behavior: animate && !reducedMotion.matches ? 'smooth' : 'instant' });
    }

    function followHash() {
      const target = slides.findIndex(slide => '#' + slide.id === location.hash);
      if (target >= 0) showSlide(target, false);
    }

    selectSlide(0);
    followHash();
    counter.hidden = false;
    track.closest('#drone-projects').querySelector('.drone-browse').hidden = false;
    window.addEventListener('hashchange', followHash);
    track.addEventListener('keydown', event => {
      const destinations = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: slides.length - 1 };
      if (!Object.hasOwn(destinations, event.key) || event.altKey || event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      showSlide(destinations[event.key]);
    });

    // Native touch and trackpad scrolling settle at the nearest snap point.
    track.addEventListener('scroll', () => {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        if (track.classList.contains('is-dragging')) return;
        const nearest = slides.reduce((best, slide, i) =>
          Math.abs(slide.offsetLeft - track.scrollLeft) < Math.abs(slides[best].offsetLeft - track.scrollLeft) ? i : best, 0);
        if (nearest !== index) selectSlide(nearest);
      }, 100);
    }, { passive: true });

    enableMouseDrag(track, (left, step) => showSlide(index + step));
  });

  document.querySelectorAll('.hope-gallery').forEach(track => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    function scrollBySlide(left, step) {
      const stride = track.children[1].offsetLeft - track.children[0].offsetLeft;
      track.scrollTo({ left: left + step * stride, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    }
    enableMouseDrag(track, scrollBySlide);
    track.addEventListener('keydown', event => {
      if (event.altKey || event.metaKey || event.ctrlKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      scrollBySlide(track.scrollLeft, event.key === 'ArrowRight' ? 1 : -1);
    });
  });

  // Capture only after horizontal movement so a click still plays the cover.
  function enableMouseDrag(track, onRelease) {
    let drag = null;
    let suppressClick = false;
    track.addEventListener('dragstart', event => event.preventDefault());
    track.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'mouse' || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.target.closest('button')) return;
      drag = { id: event.pointerId, x: event.clientX, left: track.scrollLeft, moved: false };
    });
    track.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId || !event.buttons) return;
      const delta = event.clientX - drag.x;
      if (!drag.moved) {
        if (Math.abs(delta) < 6) return;
        drag.moved = true;
        track.classList.add('is-dragging');
        track.setPointerCapture(event.pointerId);
      }
      track.scrollLeft = drag.left - delta;
    });

    function finishDrag(event) {
      if (drag?.id !== event.pointerId) return;
      const { moved, x, left } = drag;
      drag = null;
      if (!moved) return;
      const delta = x - event.clientX;
      const step = event.type === 'pointerup' && Math.abs(delta) > Math.min(65, track.clientWidth * 0.15) ? Math.sign(delta) : 0;
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 0);
      track.classList.remove('is-dragging');
      onRelease(left, step);
    }
    track.addEventListener('pointerup', finishDrag);
    track.addEventListener('pointercancel', finishDrag);
    track.addEventListener('lostpointercapture', finishDrag);
    track.addEventListener('click', event => {
      if (!suppressClick) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
  }

  document.querySelectorAll('.project-card').forEach(card => {
    const details = card.querySelector('.project-details');
    details?.addEventListener('toggle', () => card.classList.toggle('is-expanded', details.open));
  });

  const projectDialog = document.querySelector('.project-viewer');
  if (projectDialog && typeof projectDialog.showModal === 'function') {
    const projectTitle = projectDialog.querySelector('#project-viewer-title');
    const projectIntro = projectDialog.querySelector('#project-viewer-intro');
    const projectMeta = projectDialog.querySelector('.project-viewer-meta');
    const projectSections = projectDialog.querySelector('.project-viewer-sections');
    const projectTopics = projectDialog.querySelector('.project-viewer-topics');
    const projectSource = projectDialog.querySelector('.project-viewer-source');
    const projectClose = projectDialog.querySelector('.project-viewer-close');
    let projectOpener;
    let projectScroll = 0;
    let projectBackdropDown = false;

    function renderDemo(player, index = 0, play = false) {
      const links = Array.from(player.querySelectorAll('.demo-playlist [data-demo-index]'));
      const selected = links[index] || links[0] || player.querySelector('[data-demo-external]');
      const demoTitle = selected.dataset.demoName || selected.textContent;
      const stage = player.querySelector('.demo-stage');
      const url = new URL(selected.href);
      player.dataset.demoIndex = String(index);
      links.forEach(link => {
        if (link === selected) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
      player.querySelector('[data-demo-title]').textContent = demoTitle;
      player.querySelectorAll('[data-demo-note]').forEach(note => {
        note.hidden = Number(note.dataset.demoNote) !== index;
      });
      player.querySelector('[data-demo-external]').href = selected.href;
      stage.replaceChildren();
      if (play && url.hostname === 'www.youtube.com') {
        stage.append(createYouTubePlayer(url, demoTitle));
      } else {
        const poster = document.createElement('a');
        poster.className = 'demo-poster';
        poster.dataset.playDemo = '';
        poster.href = selected.href;
        const isDrive = url.hostname === 'drive.google.com';
        poster.setAttribute('aria-label', isDrive ? `Watch ${demoTitle} on Google Drive` : `Play ${demoTitle}`);
        if (isDrive) {
          poster.target = '_blank';
          poster.rel = 'noopener';
        }
        const img = document.createElement('img');
        img.src = selected.dataset.demoPoster || player.dataset.demoPoster;
        img.alt = demoTitle;
        const label = document.createElement('span');
        label.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 11 7-11 7Z"/></svg>';
        label.append(document.createTextNode(isDrive ? 'Watch on Google Drive ↗' : `Play ${demoTitle}`));
        poster.append(img, label);
        stage.append(poster);
      }
    }

    function stopCaseMedia() {
      projectSections.querySelectorAll('.case-player').forEach(player => {
        if (player.querySelector('iframe')) renderDemo(player, Number(player.dataset.demoIndex || 0));
      });
    }

    function addTopicTabs(panels) {
      const list = document.createElement('div');
      list.className = 'project-topic-tabs';
      list.setAttribute('role', 'tablist');
      list.setAttribute('aria-label', 'Project topics');

      function select(index, focus) {
        panels.forEach((panel, i) => {
          const active = i === index;
          const tab = list.children[i];
          panel.hidden = !active;
          tab.tabIndex = active ? 0 : -1;
          tab.setAttribute('aria-selected', String(active));
        });
        if (focus) {
          const tab = list.children[index];
          tab.focus({ preventScroll: true });
          tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
      }

      panels.forEach((panel, index) => {
        const tab = document.createElement('button');
        tab.type = 'button';
        tab.id = 'topic-tab-' + index;
        panel.id = 'topic-panel-' + index;
        tab.textContent = panel.dataset.topic;
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-controls', panel.id);
        panel.setAttribute('role', 'tabpanel');
        panel.setAttribute('aria-labelledby', tab.id);
        panel.tabIndex = 0;
        tab.addEventListener('click', () => select(index, true));
        tab.addEventListener('keydown', event => {
          const destinations = {
            ArrowRight: (index + 1) % panels.length,
            ArrowLeft: (index + panels.length - 1) % panels.length,
            Home: 0,
            End: panels.length - 1,
          };
          if (!(event.key in destinations)) return;
          event.preventDefault();
          select(destinations[event.key], true);
        });
        list.append(tab);
      });
      projectSections.prepend(list);
      select(0, false);
    }

    function openProject(card, button) {
      closeInlineVideo();
      projectOpener = button;
      const isCase = card.classList.contains('project-case');
      projectDialog.classList.toggle('is-case-study', isCase);
      projectMeta.hidden = false;
      projectTitle.textContent = card.dataset.projectTitle || card.querySelector('h2').textContent;
      projectIntro.textContent = card.querySelector('.project-description').textContent;
      projectMeta.textContent = card.querySelector('.project-byline > span:last-child').textContent;
      projectSections.replaceChildren(...Array.from(card.querySelectorAll('.details-body > div'), section => section.cloneNode(true)));
      projectSections.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
      const topicPanels = projectSections.querySelectorAll(':scope > [data-topic]');
      projectIntro.hidden = topicPanels.length > 0;
      if (topicPanels.length) addTopicTabs(topicPanels);
      projectTopics.replaceChildren(card.querySelector('.project-topics').cloneNode(true));
      const cardSource = card.querySelector('.source-link');
      projectSource.href = cardSource.href;
      projectSource.replaceChildren(...Array.from(cardSource.childNodes, node => node.cloneNode(true)));
      if (isCase) {
        projectSections.querySelectorAll('.case-player').forEach(player => renderDemo(player));
      }
      projectScroll = window.scrollY;
      document.body.style.top = `-${projectScroll}px`;
      document.body.classList.add('viewer-open');
      projectDialog.showModal();
      projectDialog.scrollTop = 0;
      projectClose.focus({ preventScroll: true });
      if (isCase && button.dataset.projectDemoIndex !== undefined) {
        const player = projectSections.querySelector('.case-player');
        if (player) renderDemo(player, Number(button.dataset.projectDemoIndex), true);
      }
    }

    document.querySelectorAll('.project-card').forEach(card => {
      if (card.classList.contains('project-case')) {
        card.classList.add('has-project-viewer');
        const titleLink = card.querySelector('.project-title-link');
        const openers = [...card.querySelectorAll('[data-project-open]'), ...document.querySelectorAll('[data-project-target="' + card.id + '"]')];
        openers.forEach(link => {
          link.setAttribute('aria-haspopup', 'dialog');
          link.setAttribute('aria-controls', 'project-viewer');
          link.addEventListener('click', event => {
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            openProject(card, link);
          });
        });
        card.addEventListener('click', event => {
          if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.target.closest('a, button, summary, input, textarea, select, video, figcaption') || window.getSelection()?.toString().trim()) return;
          openProject(card, titleLink);
        });
        return;
      }
      const actions = document.createElement('div');
      actions.className = 'project-actions';
      actions.append(card.querySelector('.project-topics').cloneNode(true));
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'project-read-more';
      button.textContent = 'Read more';
      button.setAttribute('aria-label', `Read more about ${card.querySelector('h2').textContent}`);
      button.setAttribute('aria-haspopup', 'dialog');
      button.setAttribute('aria-controls', 'project-viewer');
      const arrow = document.createElement('span');
      arrow.textContent = '↗';
      arrow.setAttribute('aria-hidden', 'true');
      button.append(arrow);
      button.addEventListener('click', () => openProject(card, button));
      actions.append(button);
      card.querySelector('.project-details').before(actions);
      card.classList.add('has-project-viewer');
      // Nested links retain their own action, and dragging to select text must
      // never open the project. The visible button is the keyboard equivalent.
      card.addEventListener('click', event => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.target.closest('a, button, summary, input, textarea, select, video, figcaption, .hope-gallery') || window.getSelection()?.toString().trim()) return;
        openProject(card, button);
      });
    });

    projectDialog.addEventListener('click', event => {
      const demoLink = event.target.closest('[data-demo-index], [data-play-demo]');
      if (!demoLink || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (demoLink.hasAttribute('data-play-demo') && new URL(demoLink.href).hostname === 'drive.google.com') return;
      event.preventDefault();
      const player = demoLink.closest('.case-player');
      const index = Number(demoLink.dataset.demoIndex ?? player.dataset.demoIndex ?? 0);
      renderDemo(player, index, true);
      player.querySelector('iframe')?.focus({ preventScroll: true });
    });

    projectClose.addEventListener('click', () => projectDialog.close());
    projectDialog.addEventListener('keydown', event => {
      if (event.key !== 'Tab') return;
      if (event.shiftKey && event.target === projectClose) {
        event.preventDefault();
        projectSource.focus();
      } else if (!event.shiftKey && event.target === projectSource) {
        event.preventDefault();
        projectClose.focus();
      }
    });
    const isProjectBackdrop = event => {
      const bounds = projectDialog.getBoundingClientRect();
      return event.target === projectDialog && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom);
    };
    projectDialog.addEventListener('pointerdown', event => { projectBackdropDown = isProjectBackdrop(event); });
    projectDialog.addEventListener('click', event => {
      if (projectBackdropDown && isProjectBackdrop(event)) projectDialog.close();
      projectBackdropDown = false;
    });
    projectDialog.addEventListener('close', () => {
      stopCaseMedia();
      document.body.classList.remove('viewer-open');
      document.body.style.top = '';
      window.scrollTo({ top: projectScroll, behavior: 'instant' });
      projectOpener?.focus({ preventScroll: true });
    });
  }

})();
