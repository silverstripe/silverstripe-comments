/**
 * Front-end behaviour for silverstripe/comments.
 *
 * Plain JavaScript with no dependencies or build step. Form validation uses the browser's
 * built-in constraint validation, with the messages from the form fields' data-msg-* attributes.
 */
(() => {
  const t = (key, fallback) => window.ss?.i18n?._t(key, fallback) ?? fallback;

  /**
   * Show the field's own message (data-msg-required, data-msg-email) instead of the browser default
   */
  const initValidation = (form) => {
    form.addEventListener('invalid', (event) => {
      const field = event.target;
      const { validity, dataset } = field;

      if (validity.valueMissing && dataset.msgRequired) {
        field.setCustomValidity(dataset.msgRequired);
      } else if (validity.typeMismatch && dataset.msgEmail) {
        field.setCustomValidity(dataset.msgEmail);
      }
    }, true);

    // Clear the custom message as soon as the value changes so it is validated again
    form.addEventListener('input', (event) => event.target.setCustomValidity?.(''));
  };

  /**
   * Reply forms are hidden until their "Reply to" button is pressed, unless the page was opened
   * from that comment's permalink
   */
  const hideReplyForms = (root) => {
    const hash = window.location.hash.slice(1);

    root.querySelectorAll('.comment-reply-link').forEach((button) => {
      const form = document.getElementById(button.getAttribute('aria-controls'));
      const formHolder = form?.closest('.comment-reply-form-holder');
      if (!formHolder) {
        return;
      }

      const permalink = button.closest('.comment')?.querySelector('.info')?.id;
      const open = hash !== '' && permalink === hash;
      formHolder.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
    });
  };

  const initReplyForms = (holder) => {
    hideReplyForms(holder);

    holder.addEventListener('click', (event) => {
      const button = event.target.closest('.comment-reply-link');
      if (!button) {
        return;
      }

      const formHolder = document
        .getElementById(button.getAttribute('aria-controls'))
        ?.closest('.comment-reply-form-holder');
      if (!formHolder) {
        return;
      }

      const open = formHolder.hidden;

      // Only one reply form is open at a time
      holder.querySelectorAll('.comment-reply-link[aria-expanded="true"]').forEach((other) => {
        other.setAttribute('aria-expanded', 'false');
      });
      holder.querySelectorAll('.comment-reply-form-holder').forEach((other) => {
        other.hidden = true;
      });

      formHolder.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
      if (open) {
        formHolder.querySelector('textarea, input:not([type="hidden"])')?.focus();
      }
    });
  };

  /**
   * Approve, spam, not-spam and delete links on a comment are sent in the background
   */
  const initModeration = (holder) => {
    holder.addEventListener('click', async (event) => {
      const link = event.target.closest('.comment-moderation-options a');
      if (!link) {
        return;
      }
      event.preventDefault();

      const isDelete = link.classList.contains('delete');
      if (isDelete && !window.confirm(t(
        'CommentsInterface_singlecomment_ss.DELETE_CONFIRMATION',
        'Are you sure you want to delete this comment?'
      ))) {
        return;
      }

      const comment = link.closest('.comment');

      try {
        const response = await fetch(link.href, {
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { 'X-Requested-With': 'XMLHttpRequest' },
        });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        if (isDelete) {
          const list = comment.parentElement;
          comment.remove();
          if (list && !list.children.length) {
            const empty = holder.querySelector('.no-comments-yet');
            if (empty) {
              empty.style.display = '';
            }
          }
          return;
        }

        comment.innerHTML = await response.text();
        if (link.classList.contains('spam')) {
          comment.classList.add('spam');
        } else if (link.classList.contains('ham')) {
          comment.classList.remove('spam');
        } else if (link.classList.contains('approve')) {
          comment.classList.remove('unmoderated');
        }
        hideReplyForms(comment);
      } catch {
        window.alert(t(
          'CommentsInterface_singlecomment_ss.AJAX_ERROR',
          'An error occurred whilst updating the comment'
        ));
      }
    });
  };

  const init = () => {
    document.querySelectorAll('.comments-holder-container').forEach((container) => {
      container.querySelectorAll('form').forEach(initValidation);

      const holder = container.querySelector('.comments-holder');
      if (holder) {
        initReplyForms(holder);
        initModeration(holder);
      }
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
