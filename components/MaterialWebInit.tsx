'use client';

import { useEffect } from 'react';

/**
 * Registers Material Web (M3) components so they can be used in the app.
 * Import this once in the root layout.
 */
export default function MaterialWebInit() {
  useEffect(() => {
    import('@material/web/button/filled-button.js');
    import('@material/web/button/outlined-button.js');
    import('@material/web/button/text-button.js');
    import('@material/web/list/list.js');
    import('@material/web/list/list-item.js');
    import('@material/web/menu/menu.js');
    import('@material/web/menu/menu-item.js');
    import('@material/web/divider/divider.js');
    import('@material/web/textfield/outlined-text-field.js');
  }, []);
  return null;
}
