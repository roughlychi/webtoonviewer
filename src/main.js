// 스타일 순서 중요: 커스텀 CSS 다음에 Tailwind (기존 CDN 방식과 동일한 우선순위)
import './styles/style.css';
import './styles/tailwind.css';

import { getActiveSlotId } from './js/state.js';
import { switchToSlot, setSlotChangeHandler } from './js/slots.js';
import { renderActiveColumns } from './js/columns.js';
import './js/drag.js';
import './js/glow.js';
import './js/tooltip.js';
import { applyZoom } from './js/zoom.js';
import './js/scroll.js';
import { applyThemeChoice } from './js/theme.js';
import { initDriveSync } from './js/drive/sync.js';

setSlotChangeHandler(renderActiveColumns);

// Initialize: White/Light mode default, 100% zoom, Slot 1 active
applyThemeChoice('light');
applyZoom(1.0);
switchToSlot(getActiveSlotId());
initDriveSync();
