(() => {
  const work = document.querySelector('#work');
  if (!work) return;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const plainClick = event => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
  let activeVideo;

  function closeVideo(restoreFocus = false) {
    if (!activeVideo) return;
    const { frame, poster, close } = activeVideo;
    frame.replaceWith(poster);
    close.hidden = true;
    activeVideo = null;
    if (restoreFocus) poster.focus({ preventScroll: true });
  }

  // The gallery and project dialog use the same posters, captions and controls.
  function setupReel(reel, initial = 0) {
    const track = reel.querySelector('.clip-track');
    const slides = Array.from(track.children);
    reel.append(document.querySelector('#reel-tools').content.cloneNode(true));
    const options = reel.querySelector('.clip-options');
    const close = reel.querySelector('.clip-close');
    const title = reel.querySelector('.clip-title');
    const notes = reel.querySelector('.clip-notes');
    let index = initial;
    let settleTimer;

    function selectSlide(next) {
      if (activeVideo && track.contains(activeVideo.frame) && next !== index) closeVideo();
      if (next !== index && slides[index].contains(document.activeElement)) track.focus({ preventScroll: true });
      index = next;
      slides.forEach((slide, i) => {
        slide.inert = i !== index;
        options.children[i].setAttribute('aria-pressed', String(i === index));
      });
      const caption = slides[index].querySelector('figcaption span');
      title.textContent = caption.textContent;
      title.title = caption.title;
      reel.querySelector('.clip-count').textContent = (index + 1) + ' / ' + slides.length;
      notes.querySelector('a').href = slides[index].querySelector('a').href;
      notes.querySelector('div').replaceChildren(...Array.from(slides[index].querySelectorAll('figcaption p'), p => p.cloneNode(true)));
    }

    function showSlide(next, animate = true) {
      const target = Math.max(0, Math.min(next, slides.length - 1));
      const smooth = animate && !reducedMotion.matches && Math.abs(target - index) <= 1;
      if (target !== index) selectSlide(target);
      track.scrollTo({ left: slides[target].offsetLeft, behavior: smooth ? 'smooth' : 'instant' });
    }

    slides.forEach((slide, i) => {
      const poster = slide.querySelector('a');
      const caption = slide.querySelector('figcaption span');
      const thumb = document.createElement('button');
      thumb.type = 'button';
      thumb.title = caption.title || caption.textContent;
      thumb.setAttribute('aria-label', 'Show ' + thumb.title);
      const image = poster.querySelector('img').cloneNode();
      image.alt = '';
      thumb.append(image);
      thumb.addEventListener('click', () => showSlide(i));
      options.append(thumb);

      poster.addEventListener('click', event => {
        if (!plainClick(event)) return;
        event.preventDefault();
        closeVideo();
        showSlide(i, false);
        const frame = document.createElement('iframe');
        frame.title = caption.textContent + ' video player';
        frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
        frame.allowFullscreen = true;
        frame.referrerPolicy = 'strict-origin-when-cross-origin';
        const videoId = new URL(poster.href).searchParams.get('v');
        frame.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(videoId) + '?autoplay=1&rel=0';
        poster.replaceWith(frame);
        activeVideo = { frame, poster, close };
        close.hidden = false;
        frame.focus({ preventScroll: true });
      });
    });

    close.addEventListener('click', () => closeVideo(true));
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
        if (!track.clientWidth || track.classList.contains('is-dragging')) return;
        const nearest = slides.reduce((best, slide, i) =>
          Math.abs(slide.offsetLeft - track.scrollLeft) < Math.abs(slides[best].offsetLeft - track.scrollLeft) ? i : best, 0);
        if (nearest !== index) selectSlide(nearest);
      }, 110);
    }, { passive: true });

    enableMouseDrag(track, step => showSlide(index + step));
    reel.classList.add('ready');
    selectSlide(initial);
    showSlide(initial, false);
    return showSlide;
  }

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
      const { moved, x } = drag;
      drag = null;
      if (!moved) return;
      const delta = x - event.clientX;
      const step = event.type === 'pointerup' && Math.abs(delta) > Math.min(65, track.clientWidth * 0.15) ? Math.sign(delta) : 0;
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 0);
      track.classList.remove('is-dragging');
      onRelease(step);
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

  work.addEventListener('switchproject', () => closeVideo());
  const reels = new Map();
  work.querySelectorAll('.reel').forEach(reel => reels.set(reel, setupReel(reel)));

  function setView(view) {
    closeVideo();
    work.classList.toggle('is-list', view === 'list');
    work.querySelectorAll('[data-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
    if (view === 'gallery') {
      reels.forEach((show, reel) => show(Array.from(reel.querySelectorAll('figure')).findIndex(slide => !slide.inert), false));
    }
  }

  const views = work.querySelector('.work-views');
  if (views) views.hidden = false;
  work.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') !== 'true') setView(button.dataset.view);
  }));

  // The comparison uses the same verified samples as the results table.
  const sample = work.querySelector('#sample');
  const rows = Array.from(work.querySelectorAll('.compression-table tbody tr'));
  sample.replaceChildren(...rows.map((row, index) => new Option(row.cells[0].textContent, index)));
  sample.value = rows.findIndex(row => row.cells[0].textContent === 'Moby-Dick');
  sample.disabled = false;
  function compareSample() {
    const row = rows[sample.value];
    const largest = Math.max(row.dataset.original, row.dataset.packed);
    ['original', 'packed'].forEach((key, i) => {
      const bar = work.querySelector('.compression-bar.' + key);
      bar.style.width = (100 * row.dataset[key] / largest) + '%';
      bar.parentNode.querySelector('strong').textContent = row.cells[i + 1].textContent;
    });
    work.querySelector('.compression-result strong').textContent = row.cells[3].textContent;
  }
  sample.addEventListener('change', compareSample);
  compareSample();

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
    function addTopicTabs(panels) {
      const list = document.createElement('div');
      list.className = 'project-topic-tabs';
      list.setAttribute('role', 'tablist');
      list.setAttribute('aria-label', 'Project topics');

      function select(index, focus) {
        if (index !== 0) closeVideo();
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

    function openProject(project, opener) {
      closeVideo();
      projectOpener = opener;
      projectTitle.textContent = project.querySelector('h3').textContent;
      projectIntro.textContent = project.querySelector('.project-description').textContent;
      projectMeta.textContent = project.querySelector('.project-kicker span').textContent;
      projectSections.replaceChildren(...Array.from(project.querySelectorAll('.details-body > div'), section => section.cloneNode(true)));
      projectSections.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
      const panels = projectSections.querySelectorAll(':scope > [data-topic]');
      projectIntro.hidden = panels.length > 0;
      projectDialog.classList.toggle('is-case-study', !panels.length);
      if (panels.length) addTopicTabs(panels);
      projectTopics.replaceChildren(project.querySelector('.project-topics').cloneNode(true));
      const source = project.querySelector('.source-link');
      projectSource.href = source.href;
      projectSource.replaceChildren(...Array.from(source.childNodes, node => node.cloneNode(true)));

      projectScroll = window.scrollY;
      document.body.style.top = '-' + projectScroll + 'px';
      document.body.classList.add('viewer-open');
      projectDialog.showModal();
      const track = project.querySelector('.clip-track');
      if (track) {
        const reel = document.createElement('div');
        reel.className = 'reel';
        reel.append(track.cloneNode(true));
        reel.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
        if (panels.length) {
          panels[0].append(reel, project.querySelector('.media-credit').cloneNode(true));
        } else {
          projectSections.prepend(reel);
        }
        setupReel(reel, Array.from(track.children).findIndex(slide => !slide.inert));
      }
      projectDialog.scrollTop = 0;
      projectClose.focus({ preventScroll: true });
    }

    work.querySelectorAll('.project').forEach(project => {
      project.querySelector('.project-details').hidden = true;
      project.querySelectorAll('[data-project-open]').forEach(link => {
        link.setAttribute('aria-haspopup', 'dialog');
        link.setAttribute('aria-controls', 'project-viewer');
        link.addEventListener('click', event => {
          if (!plainClick(event)) return;
          event.preventDefault();
          openProject(project, link);
        });
      });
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
      closeVideo();
      projectSections.replaceChildren();
      document.body.classList.remove('viewer-open');
      document.body.style.top = '';
      window.scrollTo({ top: projectScroll, behavior: 'instant' });
      projectOpener?.focus({ preventScroll: true });
    });
  }

  // Keep existing project and clip links usable, including links opened in a new tab.
  function followHash() {
    const target = document.getElementById(location.hash.slice(1));
    if (!target || !work.contains(target) || target === work) return;
    const project = target.closest('.project') || target.querySelector('.project');
    if (project) work.dispatchEvent(new CustomEvent('showproject', { detail: project }));
    setView('gallery');
    (project || target).scrollIntoView({ block: 'start' });
    if (target.matches('figure')) {
      reels.get(target.closest('.reel'))(Array.from(target.parentNode.children).indexOf(target), false);
    } else if (target.closest('.project-details')?.hidden) {
      project.querySelector('[data-project-open]').click();
    }
  }
  window.addEventListener('hashchange', followHash);
  followHash();
})();
