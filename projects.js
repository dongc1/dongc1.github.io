(() => {
  const work = document.querySelector('#work');
  const index = work.querySelector('.project-index');
  const projects = Array.from(work.querySelectorAll('.project'));
  const compactLabels = ['HOPE', 'Cleanup', 'Tracking', 'Racing', 'Huffman'];
  let current = -1;

  function highlight(position) {
    if (current === position) return;
    current = position;
    Array.from(index.children).forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === current));
    });
  }

  projects.forEach((project, position) => {
    const title = project.querySelector('h3').textContent;
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-controls', project.id);
    const number = document.createElement('span');
    number.textContent = project.dataset.number;
    const label = document.createElement('span');
    label.className = 'index-title';
    label.textContent = title;
    const compact = document.createElement('span');
    compact.className = 'compact-label';
    compact.textContent = compactLabels[position];
    const shortName = compact.textContent;
    button.setAttribute('aria-label', title.toLowerCase().includes(shortName.toLowerCase()) ? title : title + ' (' + shortName + ')');
    button.append(number, label, compact);
    button.addEventListener('click', () => {
      if (position !== current) work.dispatchEvent(new Event('switchproject'));
      project.scrollIntoView({ block: 'start' });
      highlight(position);
    });
    button.addEventListener('keydown', event => {
      const destination = { ArrowDown: position + 1, ArrowRight: position + 1, ArrowUp: position - 1, ArrowLeft: position - 1, Home: 0, End: projects.length - 1 };
      if (!Object.hasOwn(destination, event.key) || event.metaKey || event.altKey || event.ctrlKey) return;
      event.preventDefault();
      const target = index.children[(destination[event.key] + projects.length) % projects.length];
      target.focus({ preventScroll: true });
      target.click();
    });
    index.append(button);
  });

  index.hidden = false;
  work.classList.add('has-index');

  const enableLabels = () => index.classList.remove('is-dismissed');
  index.addEventListener('pointerenter', enableLabels);
  index.addEventListener('focusin', enableLabels);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && index.matches(':hover, :focus-within')) {
      index.classList.add('is-dismissed');
    }
  });

  // Follow the project at the reading position without hiding any of the others.
  function syncIndex() {
    if (document.body.classList.contains('viewer-open')) return;
    const offset = parseFloat(getComputedStyle(projects[0]).scrollMarginTop);
    const line = Math.max(offset + 2, window.innerHeight * .4);
    let position = 0;
    while (position + 1 < projects.length && projects[position + 1].getBoundingClientRect().top <= line) position++;
    highlight(position);
  }

  window.addEventListener('scroll', syncIndex, { passive: true });
  window.addEventListener('resize', syncIndex);
  work.addEventListener('showproject', event => highlight(projects.indexOf(event.detail)));
  syncIndex();
})();
