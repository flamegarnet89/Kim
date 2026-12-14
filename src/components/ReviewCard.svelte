
<script lang="ts">
  import { tick } from 'svelte';
  import type { Post } from '../lib/types';
  import {
    isSquareReviewTag,
    PROGRESSION_TAGS,
    PROTAGONIST_TAGS,
    sortReviewTags,
    type ProgressionTag,
    type ProtagonistTag,
  } from '../lib/review-tags';

  type Props = {
    post: Post;
    layout: 'wide' | 'cover' | 'tier' | 'all-posts';
    tagColorClasses?: Record<string, string>;
    displayTagLabels?: Record<string, string>;
    isBookmarked?: boolean;
    onToggleBookmark?: (slug: string) => void;
  };

  let {
    post,
    layout,
    tagColorClasses = {},
    displayTagLabels = {},
    isBookmarked = false,
    onToggleBookmark,
  }: Props = $props();

  function tagShapeClass(tag: string): string {
    return isSquareReviewTag(tag) ? 'rounded' : 'rounded-full';
  }

  function displayableTags(tags: string[]): string[] {
    return tags.filter((tag) => tag !== 'book' && tag !== 'series');
  }

  function formatSeriesWordCount(count: number): string {
    return new Intl.NumberFormat('en-US').format(count);
  }

  function formatDate(date: string): string {
    return new Intl.DateTimeFormat('en', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(new Date(date));
  }

  function roundedTagColorClass(tag: string): string {
    if (isSquareReviewTag(tag)) return '';
    if (PROGRESSION_TAGS.includes(tag as ProgressionTag)) {
      return 'review-tag-progression';
    }
    if (PROTAGONIST_TAGS.includes(tag as ProtagonistTag)) {
      return 'review-tag-protagonist';
    }
    return 'review-tag-generic';
  }

  // Explicit sizes avoid auto sizing a newly mounted card before its grid
  // has laid out, which can request the largest candidate during transitions.
  const sizes = $derived(layout === 'all-posts' ? '600px' : layout === 'wide' ? '250px' : layout === 'cover'
    ? '(min-width: 640px) 250px, min(250px, calc(45vw - 20.4px))'
    : '(min-width: 640px) 150px, calc((100vw - 112px) / 3)');
  let imgEl: HTMLImageElement | undefined = $state();
  let coverReady = $state(true);
  let cardEl: HTMLElement | undefined = $state();
  let figureEl: HTMLElement | undefined = $state();
  let tagDialogEl: HTMLDialogElement | undefined = $state();
  let infoButtonEl: HTMLButtonElement | undefined = $state();
  let tagDialogPositioned = $state(false);
  let tagDialogBelow = $state(false);
  let tagDialogLeft = $state(false);
  let tagDialogOpen = $state(false);
  let dialogScrollHandler: (() => void) | undefined;
  let dialogOutsideClickHandler: ((event: MouseEvent) => void) | undefined;
  let descriptionEl: HTMLParagraphElement | undefined = $state();
  let textPanelTooTall = $state(false);

  const infoBorderColor = $derived({
    S: 'var(--color-S-600)',
    A: 'var(--color-A-300)',
    B: 'var(--color-B-300)',
    C: 'var(--color-C-300)',
    D: 'var(--color-D-300)',
    E: 'var(--color-E-300)',
    F: 'var(--color-F-300)',
    G: 'var(--color-G-300)',
    'π': 'var(--color-π-300)',
  }[post.review] ?? 'var(--color-green-300)');

 function positionTagDialog(anchorButton: HTMLButtonElement) {
    if (!tagDialogEl?.matches(':popover-open') || !figureEl) return;

    const cover = figureEl.getBoundingClientRect();
    // Close once the cover has scrolled entirely out of the viewport.
    if (cover.bottom <= 0 || cover.top >= window.innerHeight) {
      closeTagDialog();
      return;
    }

    const button = anchorButton.getBoundingClientRect();
    const buttonVisible = button.bottom > 0 && button.top < window.innerHeight;
    // When the ? has scrolled away, keep the popup attached to the visible
    // part of the cover instead.
    const anchorCenterX = button.left + button.width / 2;
    const anchorY = buttonVisible
      ? button.top
      : Math.max(8, Math.min(cover.top, window.innerHeight - 8));
    const anchorTop = buttonVisible ? button.top : anchorY;
    const anchorBottom = buttonVisible ? button.bottom : anchorY;
    const anchor = {
      left: anchorCenterX,
      right: anchorCenterX,
      top: anchorTop,
      bottom: anchorBottom,
    };
    const popup = tagDialogEl.getBoundingClientRect();
    const padding = 8;
    const arrowLength = 18;
    let left: number;
    let top: number;

    if (cover.top - popup.height - arrowLength >= padding) {
      left = Math.max(
        padding,
        Math.min(anchorCenterX - popup.width / 2, window.innerWidth - popup.width - padding)
      );
      top = cover.top - popup.height - arrowLength;
      tagDialogBelow = false;
      tagDialogLeft = false;
    } else if (cover.left - popup.width - arrowLength >= padding) {
      left = cover.left - popup.width - arrowLength;
      const buttonCenterY = button.top + button.height / 2;
      top = Math.max(
        padding,
        Math.min(buttonCenterY - popup.height / 2, window.innerHeight - popup.height - padding)
      );
      tagDialogBelow = false;
      tagDialogLeft = true;
      tagDialogEl.style.setProperty(
        '--arrow-y',
        `${buttonCenterY - top}px`
      );
    } else {
      const below = anchor.top - popup.height - arrowLength < padding;
      left = Math.max(
        padding,
        Math.min(anchorCenterX - popup.width / 2, window.innerWidth - popup.width - padding)
      );
      top = below ? anchor.bottom + arrowLength : anchor.top - popup.height - arrowLength;
      tagDialogBelow = below;
      tagDialogLeft = false;
    }
    tagDialogEl.style.left = `${left}px`;
    tagDialogEl.style.top = `${top}px`;
    tagDialogEl.style.setProperty(
      '--arrow-x',
      `${Math.max(26, Math.min(anchorCenterX - left, popup.width - 26))}px`
    );
    tagDialogPositioned = true;
  }
  async function openTagDialog(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (!tagDialogEl || !infoButtonEl) return;

    const anchorButton = event.currentTarget as HTMLButtonElement;
    if (tagDialogEl.matches(':popover-open')) {
      closeTagDialog();
      return;
    }

    stopTrackingTagDialog();

    const coverWidth =
      layout === 'tier'
        ? Math.min(250, Math.max(0, window.innerWidth * 0.45 - 20.4))
        : imgEl?.offsetWidth || figureEl?.offsetWidth || 250;
    tagDialogEl.style.setProperty('--cover-width', `${coverWidth}px`);
    tagDialogEl.style.setProperty('--mobile-dialog-width', `${coverWidth * 1.5}px`);
    tagDialogPositioned = false;
    tagDialogEl.showPopover();
    tagDialogOpen = true;
    await tick();
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    positionTagDialog(anchorButton);

    dialogScrollHandler = () => positionTagDialog(anchorButton);
    window.addEventListener('scroll', dialogScrollHandler, true);
    window.addEventListener('resize', dialogScrollHandler);
    dialogOutsideClickHandler = (event) => {
      if (
        event.target instanceof Node &&
        tagDialogEl &&
        !infoButtonEl?.contains(event.target) &&
        !tagDialogEl.contains(event.target)
      ) {
        closeTagDialog();
      }
    };
    window.addEventListener('click', dialogOutsideClickHandler, true);
  }

  function stopTrackingTagDialog() {
    if (dialogScrollHandler) {
      window.removeEventListener('scroll', dialogScrollHandler, true);
      window.removeEventListener('resize', dialogScrollHandler);
      dialogScrollHandler = undefined;
    }
    if (dialogOutsideClickHandler) {
      window.removeEventListener('click', dialogOutsideClickHandler, true);
      dialogOutsideClickHandler = undefined;
    }
    tagDialogPositioned = false;
    tagDialogOpen = false;
  }

  function closeTagDialog() {
    if (tagDialogEl?.matches(':popover-open')) tagDialogEl.hidePopover();
    stopTrackingTagDialog();
  }

  function handleTagPopoverToggle(event: Event) {
    const dialog = event.currentTarget as HTMLDialogElement;
    if (!dialog.matches(':popover-open')) stopTrackingTagDialog();
  }

  function selectedCoverMatches(img: HTMLImageElement): boolean {
    return [post.img, ...(post.cover?.srcset ?? '').split(',').map(s => s.trim().split(' ')[0])]
      .some(src => src && new URL(src, document.baseURI).href === img.currentSrc);
  }

  // Svelte skips src/srcset writes during hydration. URL sorting can reuse
  // a rank-ordered SSR node for a different book, so repair all three attrs
  // together before the browser selects an image. Hide any stale decoded cover.
  $effect(() => {
    if (!imgEl) return;
    if (imgEl.currentSrc && !selectedCoverMatches(imgEl)) coverReady = false;
    if (imgEl.getAttribute('sizes') !== sizes) imgEl.setAttribute('sizes', sizes);
    if (post.cover && imgEl.getAttribute('srcset') !== post.cover.srcset) imgEl.setAttribute('srcset', post.cover.srcset);
    else if (!post.cover) imgEl.removeAttribute('srcset');
    if (imgEl.getAttribute('src') !== post.img) imgEl.setAttribute('src', post.img);
    if (imgEl.complete && imgEl.naturalWidth && selectedCoverMatches(imgEl)) coverReady = true;
  });

  $effect(() => {
    if (layout !== 'wide' || !cardEl || !imgEl) {
      textPanelTooTall = false;
      return;
    }

    void post.name;
    void post.sentence;
    void post.tags;

    const measure = () => {
     if (!cardEl || !imgEl || !descriptionEl) return;

      // Check the card's natural height with the normal description size.
      descriptionEl.classList.remove('text-lg', 'sm:text-base');
      descriptionEl.classList.add('text-xl', 'sm:text-lg');
      const cardContentEl = cardEl.querySelector<HTMLElement>('.bg-inner');
      if (!cardContentEl) return;

      const tooTall =
        cardContentEl.getBoundingClientRect().height >
        imgEl.getBoundingClientRect().height + 1;

      textPanelTooTall = tooTall;
      descriptionEl.classList.toggle('text-xl', !tooTall);
      descriptionEl.classList.toggle('sm:text-lg', !tooTall);
      descriptionEl.classList.toggle('text-lg', tooTall);
      descriptionEl.classList.toggle('sm:text-base', tooTall);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(cardEl);
    observer.observe(imgEl);
    void document.fonts.ready.then(measure);

    return () => observer.disconnect();
  });

  const wideRoundedClass = $derived(layout === 'wide' ? 'md:rounded-l-xl' : '');

  // Tint the tier caption with the cover's own colour: sample the bottom
  // quarter of the image on a tiny canvas, average the hues of its dark
  // pixels, then rebuild the colour at fixed saturation/lightness so every
  // caption keeps uniform brightness. Empty string = neutral CSS fallback
  // (videos, all-bright/grayscale bottoms, tainted canvas).
  let captionColor = $state('');

  function captionColorFor(img: HTMLImageElement): string {
    try {
      const w = 32;
      const h = 16;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return '';
      const quarter = img.naturalHeight / 4;
      ctx.drawImage(img, 0, img.naturalHeight - quarter, img.naturalWidth, quarter, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h).data;
      let x = 0;
      let y = 0;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i] / 255;
        const g = data[i + 1] / 255;
        const b = data[i + 2] / 255;
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        if ((max + min) / 2 > 0.5) continue; // skip pixels above 50% lightness
        const chroma = max - min;
        if (chroma < 0.05) continue; // near-gray pixels carry no real hue
        let hue: number;
        if (max === r) hue = ((g - b) / chroma + 6) % 6;
        else if (max === g) hue = (b - r) / chroma + 2;
        else hue = (r - g) / chroma + 4;
        // Chroma-weighted circular mean, so hue 359° + 1° averages to 0°
        // rather than 180°, and strongly-coloured pixels dominate.
        const rad = (hue * 60 * Math.PI) / 180;
        x += Math.cos(rad) * chroma;
        y += Math.sin(rad) * chroma;
      }
      if (x === 0 && y === 0) return '';
      const mean = Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360);
      return `hsl(${mean} 35% 10%)`;
    } catch {
      return '';
    }
  }

  $effect(() => {
    if (layout !== 'tier' || !imgEl) return;
    void post.img; // re-run when the cover target changes (hydration swap)
    const img = imgEl;
    captionColor = '';
    const run = () => {
      if (selectedCoverMatches(img)) captionColor = captionColorFor(img);
    };
    if (img.complete && img.naturalWidth > 0) run();
    // Keep listening (not once): the effect above may swap `src` after an
    // order-mismatched hydration, and the new cover's load must recompute.
    img.addEventListener('load', run);
    return () => img.removeEventListener('load', run);
  });

  const bookmarkActiveColor = $derived(
    post.review === 'S' ? 'text-S-600' :
    post.review === 'A' ? 'text-A-300' :
    post.review === 'B' ? 'text-B-300' :
    post.review === 'C' ? 'text-C-300' :
    post.review === 'D' ? 'text-D-300' :
    post.review === 'E' ? 'text-D-300' :
    post.review === 'F' ? 'text-F-300' :
    post.review === 'G' ? 'text-G-300' :
    'text-purple-300'
  );
  const bookmarkHoverClass = $derived(
    post.review === 'S' ? 'hover:text-S-600' :
    post.review === 'A' ? 'hover:text-A-300' :
    post.review === 'B' ? 'hover:text-B-300' :
    post.review === 'C' ? 'hover:text-C-300' :
    post.review === 'D' ? 'hover:text-D-300' :
    post.review === 'E' ? 'hover:text-E-300' :
    post.review === 'F' ? 'hover:text-F-300' :
    post.review === 'G' ? 'hover:text-G-300' :
    'hover:text-purple-300'
  );

  function slugFromAbslink(abslink: string): string {
    // e.g. "/reviews/soul_relic/" → "soul_relic"
    return abslink.replace(/\/$/, '').split('/').pop() ?? abslink;
  }

  function toggleBookmark(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (onToggleBookmark) {
      onToggleBookmark(slugFromAbslink(post.abslink));
    }
  }

  function closeTagDialogOnBackdrop(event: MouseEvent) {
    if (event.target === event.currentTarget) {
      closeTagDialog();
    }
  }
</script>

<div class="fancy_card horizontal mx-auto relative" data-review-card>
  <div class="card_translator relative">
    <a
      class="card_rotator small_rot card_layer block"
      href={post.link}
    >
      <div class="card_layer">
        <article
          bind:this={cardEl}
          class={`review-summary ${layout === 'all-posts' ? '' : `review-${post.review}`}`}
        >
          <div class="bg2">
            <div class="bg-inner flex flex-col {layout === 'wide' ? 'md:flex-row' : ''} w-full bg-green-700">
            {#if onToggleBookmark}
                <button
                    type="button"
                    aria-label={isBookmarked ? 'Remove from reading list' : 'Add to reading list'}
                    title={isBookmarked ? 'Remove from reading list' : 'Add to reading list'}
                    class="bookmark-btn absolute top-0.5 right-0.5 z-50 rounded-full transition-all
                        {layout === 'tier' ? 'bookmark-btn--large-hit p-0.5' : 'p-1'}
                        {isBookmarked
                            ? `${bookmarkActiveColor} opacity-100`
                            : `text-green-300 opacity-40 ${bookmarkHoverClass} hover:opacity-100`}"
                    onclick={toggleBookmark}
                >
                    <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 26"
                    width={layout === 'tier' ? '18' : '24'}
                    height={layout === 'tier' ? '24' : '28'}
                    fill={isBookmarked ? 'currentColor' : 'none'}
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                    >
                    <path d="M5 2a2 2 0 0 0-2 2v20l9-4 9 4V4a2 2 0 0 0-2-2H5z" />
                    </svg>
                </button>
                {/if}
              <figure
                bind:this={figureEl}
                class="relative block flex-none bg-cover {layout === 'wide' ? '' : 'w-full'} {layout === 'all-posts' ? 'mb-4' : ''}"
                style={layout === 'all-posts'
                  ? 'width:100%;max-width:none;aspect-ratio:16/9;overflow:hidden;margin:0 0 1rem'
                  : undefined}
              >
                {#if post.video}
                  <video
                    class="block h-full w-full flex-none bg-cover mx-auto sm:ml-0 {wideRoundedClass}"
                    preload="auto"
                    playsinline
                    plays-inline
                    autoplay
                    loop
                    muted
                  >
                    <source src={post.video} type="video/mp4" />
                  </video>
                {:else}
                  <img
                    bind:this={imgEl}
                    loading="lazy"
                    class="block flex-none bg-cover mx-auto {layout === 'all-posts' ? 'w-full h-full object-cover' : ''} {wideRoundedClass}"
                    style={layout === 'all-posts'
                      ? `width:100%;height:100%;object-fit:cover;aspect-ratio:auto;visibility:${coverReady ? 'visible' : 'hidden'}`
                      : !coverReady
                        ? 'visibility:hidden'
                        : undefined}
                    {sizes}
                    srcset={post.cover?.srcset}
                    src={post.img}
                    onload={() => {
                      if (imgEl && selectedCoverMatches(imgEl)) coverReady = true;
                    }}
                    width="250"
                    height="400"
                    alt={post.name}
                  />
                {/if}
                {#if layout === 'cover' || layout === 'tier'}
                  <button
                    bind:this={infoButtonEl}
                    type="button"
                    class={`cover-info-btn absolute z-50
                      ${layout === 'tier' ? 'left-1 top-1' : 'left-2 top-2'}
                      ${layout === 'tier' ? 'cover-info-btn--small' : ''}
                      z-50
                      ${tagDialogOpen
                        ? bookmarkActiveColor
                        : `text-green-300/60 ${bookmarkHoverClass}`}`}
                    aria-label={`Show tags for ${post.name}`}
                    aria-haspopup="dialog"
                    onclick={openTagDialog}
                  >?</button>
                {/if}
              </figure>
              {#if layout === 'tier'}
                <!-- Caption strip below the cover (styled by .tier-grid in
                     fancy.css). Inner span carries the 2-line clamp so the
                     outer flex box can vertically center 1-line titles. -->
                <p class="tier-title" style:background-color={captionColor}>
                  <span>{post.name}</span>
                </p>
              {/if}
              <!-- Only the wide layout shows the text panel; cover/tier
                   previously hid it with CSS but rendered it for every card,
                   which is real HTML weight across ~160 reviews. -->
              {#if layout === 'wide' || layout === 'all-posts'}
                <div
                  class="flex flex-col {layout === 'all-posts' ? 'all-posts-review-content text-left min-h-[13.25rem] px-4 pt-0 pb-4' : 'justify-between p-4 text-center'} side-card-content"
                >
                  {#if layout === 'wide'}
                    <div class="rating mb-2">
                      <p class="small rating-{post.review}">
                        <span class="leader">{post.name}</span>
                      </p>
                    </div>
                    <p
                      bind:this={descriptionEl}
                      class="wide-card-description text-green-300 px-3 {textPanelTooTall ? 'text-lg sm:text-base' : 'text-xl sm:text-lg'}"
                    >
                      {post.sentence}
                    </p>
                  {:else}
                    {#if post.readOn}
                      <p class="text-sm text-green-300">
                        Read on {formatDate(post.readOn)}
                      </p>
                    {/if}
                    <div class="mb-3">
                      <ul class="review-card-tags flex flex-wrap text-sm font-medium -m-1 justify-center">
                        {#each displayableTags(post.tags) as tag (tag)}
                          <li class="m-1 inline-flex text-center py-1 px-3 rounded-full tag-{tag}">
                            {displayTagLabels[tag] ?? tag}
                          </li>
                        {/each}
                      </ul>
                    </div>
                  {/if}
                  {#if layout === 'all-posts'}
                    <div class="rating mb-2">
                      <p class="small rating-{post.review}">
                        <span class="leader">{post.name}</span>
                      </p>
                    </div>
                    <p class="all-posts-dates text-sm text-green-300">
                      {formatDate(post.date)}
                    </p>
                    <p class="text-green-300 text-lg all-posts-description">
                      {post.sentence}
                    </p>
                  {/if}
                  <div>
                    {#if layout === 'wide'}
                    <div class="mb-3">
                      <ul class="review-card-tags wide-card-tags flex flex-wrap font-medium -m-1 justify-center">
                        {#each sortReviewTags(
                          post.tags.filter(
                            (tag) =>
                              tag !== 'book' &&
                              tag !== 'series' &&
                              !isSquareReviewTag(tag)
                          )
                        ) as tag (tag)}
                          <li
                            class="m-1 inline-flex text-center py-0.5 sm:py-1 px-2.5 {tagShapeClass(tag)} {tagColorClasses[tag] ?? ''} tag-{tag}"
                          >
                            {displayTagLabels[tag] ?? (tag === 'royal-road' ? 'royal road' : tag)}
                          </li>
                        {/each}                        
                        {#each sortReviewTags(
                          post.tags.filter(
                            (tag) =>
                              tag !== 'book' &&
                              tag !== 'series' &&
                              isSquareReviewTag(tag)
                          )
                        ) as tag (tag)}
                          <li
                            class="square-review-tag m-1 inline-flex text-center py-0.5 sm:py-1 px-2.5 {tagShapeClass(tag)} {tagColorClasses[tag] ?? ''} tag-{tag}"
                          >
                            {tag}
                          </li>
                        {/each} 
                        {#if layout !== 'all-posts' && post.serieswordcount != null}
                          <li class="square-review-tag tag-wordcount rounded m-1 inline-flex text-center py-0.5 sm:py-1 px-2.5">
                            {formatSeriesWordCount(post.serieswordcount)} words
                          </li>
                        {/if}
                      </ul>                      
                    </div>
                    {/if}
                  </div>
                </div>
              {/if}
            </div>
          </div>
        </article>
      </div>
      <div class="card_layer card_effect card_overlay_{post.review}"></div>
      <div class="card_layer card_effect card_glare"></div>
    </a>
    {#if layout === 'cover' || layout === 'tier'}      
      <dialog
        bind:this={tagDialogEl}
        popover="manual"
        class="review-tag-dialog {tagDialogPositioned ? 'is-positioned' : ''} {tagDialogBelow ? 'is-below' : ''} {tagDialogLeft ? 'is-left' : ''}"
        style={`--info-border: ${infoBorderColor}`}
        aria-label={`Tags for ${post.name}`}
        ontoggle={handleTagPopoverToggle}
      >
        <div class="review-tag-dialog__surface">          
          <ul class="review-card-tags wide-card-tags inline-flex flex-wrap font-medium">
            {#each sortReviewTags(displayableTags(post.tags)) as tag (tag)}
              <li
                class="
                  m-1 inline-flex text-center
                  py-[1px] sm:py-[3px] px-2
                  {tagShapeClass(tag)}
                  {isSquareReviewTag(tag)
                    ? 'square-review-tag'
                    : `${roundedTagColorClass(tag)} ${tagColorClasses[tag] ?? ''}`}
                  tag-{tag}
                "
              >
                {displayTagLabels[tag] ?? tag}
              </li>
            {/each}
          </ul>
        </div>
      </dialog>
    {/if}
  </div>
</div>

<style>
  .all-posts-description {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }
  /* The parent .fancy_card rule applies transform-style: preserve-3d to ALL
     descendants, which causes 3D-rotated overlay layers inside card_rotator
     to occlude the bookmark button during hover.  Opting the button out of
     the 3D rendering context keeps it always on top. */
  .bookmark-btn {
    transform-style: flat;
  }
  .all-posts-review-content .rating {
    margin-bottom: 0.5rem;
  }

  .all-posts-review-content .rating p,
  .all-posts-review-content .all-posts-dates,
  .all-posts-review-content .all-posts-description {
    margin: 0;
  }

  .all-posts-review-content .all-posts-dates {
    margin-bottom: 0.5rem;
  }
</style>
