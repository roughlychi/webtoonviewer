/* Light / System / Dark 테마 전환 */

// Lower-right Light / System / Dark popover theme switcher (White/Light mode default)
const themeSwitcherWrap = document.getElementById('theme-switcher-wrap');
const themeTriggerBtn = document.getElementById('theme-trigger-btn');
const themeTriggerIcon = document.getElementById('theme-trigger-icon');
const themePopover = document.getElementById('theme-popover');
const themeOptionBtns = Array.from(document.querySelectorAll('.theme-option-btn'));
const systemDarkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
let currentThemeChoice = 'light';

export function applyThemeChoice(choice) {
  currentThemeChoice = choice;
  const isDark = choice === 'dark' || (choice === 'system' && systemDarkQuery && systemDarkQuery.matches);
  document.documentElement.classList.toggle('dark', isDark);

  const iconMap = { light: 'light_mode', system: 'computer', dark: 'dark_mode' };
  themeTriggerIcon.textContent = iconMap[choice] || 'light_mode';

  themeOptionBtns.forEach(function (btn) {
    const isSelected = btn.getAttribute('data-theme-choice') === choice;
    btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    const checkEl = btn.querySelector('.theme-check');
    if (checkEl) {
      checkEl.classList.toggle('opacity-0', !isSelected);
    }
  });
}

function toggleThemePopover(forceOpen) {
  const isOpen = typeof forceOpen === 'boolean' ? forceOpen : themePopover.hasAttribute('hidden');
  if (isOpen) {
    themePopover.removeAttribute('hidden');
    themeTriggerBtn.setAttribute('aria-expanded', 'true');
  } else {
    themePopover.setAttribute('hidden', '');
    themeTriggerBtn.setAttribute('aria-expanded', 'false');
  }
}

themeTriggerBtn.addEventListener('click', function (e) {
  e.stopPropagation();
  toggleThemePopover();
});

themeOptionBtns.forEach(function (btn) {
  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    applyThemeChoice(btn.getAttribute('data-theme-choice'));
    toggleThemePopover(false);
  });
});

document.addEventListener('click', function (e) {
  if (!themeSwitcherWrap.contains(e.target)) {
    toggleThemePopover(false);
  }
});

document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') toggleThemePopover(false);
});

if (systemDarkQuery && systemDarkQuery.addEventListener) {
  systemDarkQuery.addEventListener('change', function () {
    if (currentThemeChoice === 'system') applyThemeChoice('system');
  });
}
