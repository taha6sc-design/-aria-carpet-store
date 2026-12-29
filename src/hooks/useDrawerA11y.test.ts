import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';

/**
 * Automated behavioral & regression tests for useDrawerA11y and admin form focus retention.
 * Executes the real src/hooks/useDrawerA11y.ts module using esbuild + a deterministic
 * React hook/DOM/timer harness (no external test dependencies required).
 */

type CleanupFn = () => void;
type EffectEntry = {
  deps: readonly unknown[] | undefined;
  cleanup: CleanupFn | void;
};

interface FakeElement {
  tagName: string;
  id: string;
  disabled: boolean;
  offsetParent: object | null;
  isConnected: boolean;
  focusCalls: number;
  focus: () => void;
  getClientRects: () => unknown[];
  contains: (el: FakeElement | null) => boolean;
  querySelector: (selector: string) => FakeElement | null;
  querySelectorAll: (selector: string) => FakeElement[];
}

function createFakeElement(tagName: string, id: string, state: { activeElement: FakeElement | null }): FakeElement {
  const el: FakeElement = {
    tagName,
    id,
    disabled: false,
    offsetParent: {},
    isConnected: true,
    focusCalls: 0,
    focus() {
      this.focusCalls += 1;
      state.activeElement = this;
    },
    getClientRects: () => [{}],
    contains: (other) => other === el,
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  return el;
}

function depsEqual(prev: readonly unknown[] | undefined, next: readonly unknown[] | undefined): boolean {
  if (!prev || !next || prev.length !== next.length) return false;
  for (let i = 0; i < prev.length; i += 1) {
    if (!Object.is(prev[i], next[i])) return false;
  }
  return true;
}

function createTestHarness() {
  const state = {
    activeElement: null as FakeElement | null,
    overflow: 'auto',
    nextTimerId: 1,
  };
  const timers = new Map<number, () => void>();
  const listeners = new Map<string, Set<(event: Record<string, unknown>) => void>>();

  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevDocument = (globalThis as { document?: unknown }).document;
  const prevHTMLElement = (globalThis as { HTMLElement?: unknown }).HTMLElement;

  class FakeHTMLElement {}

  const fakeWindow = {
    setTimeout(fn: () => void, _ms: number) {
      const id = state.nextTimerId++;
      timers.set(id, fn);
      return id;
    },
    clearTimeout(id: number) {
      timers.delete(id);
    },
  };

  const fakeDocument = {
    get activeElement() {
      return state.activeElement;
    },
    body: {
      style: {
        get overflow() {
          return state.overflow;
        },
        set overflow(val: string) {
          state.overflow = val;
        },
      },
    },
    addEventListener(type: string, handler: (event: Record<string, unknown>) => void) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(handler);
    },
    removeEventListener(type: string, handler: (event: Record<string, unknown>) => void) {
      listeners.get(type)?.delete(handler);
    },
  };

  (globalThis as { window?: unknown }).window = fakeWindow;
  (globalThis as { document?: unknown }).document = fakeDocument;
  (globalThis as { HTMLElement?: unknown }).HTMLElement = FakeHTMLElement;

  const makeEl = (tagName: string, id: string): FakeElement => {
    const raw = createFakeElement(tagName, id, state);
    Object.setPrototypeOf(raw, FakeHTMLElement.prototype);
    return raw;
  };

  const makeContainer = (id: string, children: FakeElement[]): FakeElement => {
    const container = makeEl('SECTION', id);
    container.contains = (other) => other === container || (other !== null && children.includes(other));
    container.querySelector = () => children[0] ?? null;
    container.querySelectorAll = () => children.filter((c) => !c.disabled);
    return container;
  };

  // Minimal synchronous React hook state machine scoped to one component instance.
  const refs: Array<{ current: unknown }> = [];
  const effects: Array<EffectEntry | undefined> = [];
  let pendingEffects: Array<{ idx: number; fn: () => CleanupFn | void; deps?: readonly unknown[] }> = [];
  let refCursor = 0;
  let effectCursor = 0;

  const reactShim = {
    useRef<T>(initial: T) {
      const idx = refCursor++;
      if (!refs[idx]) refs[idx] = { current: initial };
      return refs[idx] as { current: T };
    },
    useEffect(fn: () => CleanupFn | void, deps?: readonly unknown[]) {
      const idx = effectCursor++;
      const prev = effects[idx];
      if (!prev || !depsEqual(prev.deps, deps)) {
        pendingEffects.push({ idx, fn, deps });
      }
    },
  };

  let effectRunCount = 0;
  let effectCleanupCount = 0;

  const flushEffects = () => {
    const batch = pendingEffects;
    pendingEffects = [];
    for (const item of batch) {
      const prev = effects[item.idx];
      if (prev && typeof prev.cleanup === 'function') {
        prev.cleanup();
        if (item.idx === 1) effectCleanupCount += 1;
      }
      const cleanup = item.fn();
      effects[item.idx] = { deps: item.deps, cleanup };
      if (item.idx === 1) effectRunCount += 1;
    }
  };

  const flushTimers = () => {
    const current = Array.from(timers.entries());
    timers.clear();
    for (const [, fn] of current) fn();
  };

  const dispatchKey = (key: string, shiftKey = false) => {
    let defaultPrevented = false;
    const event = {
      key,
      shiftKey,
      preventDefault() {
        defaultPrevented = true;
      },
    };
    for (const handler of Array.from(listeners.get('keydown') ?? [])) {
      handler(event);
    }
    return defaultPrevented;
  };

  const renderWithHook = (
    hookFn: (opts: {
      isOpen: boolean;
      onClose: () => void;
      containerRef: { current: FakeElement | null };
      initialFocusRef?: { current: FakeElement | null };
    }) => void,
    opts: {
      isOpen: boolean;
      onClose: () => void;
      containerRef: { current: FakeElement | null };
      initialFocusRef?: { current: FakeElement | null };
    }
  ) => {
    refCursor = 0;
    effectCursor = 0;
    pendingEffects = [];
    hookFn(opts);
    flushEffects();
  };

  const dispose = () => {
    for (const entry of effects) {
      if (entry && typeof entry.cleanup === 'function') entry.cleanup();
    }
    timers.clear();
    listeners.clear();
    (globalThis as { window?: unknown }).window = prevWindow;
    (globalThis as { document?: unknown }).document = prevDocument;
    (globalThis as { HTMLElement?: unknown }).HTMLElement = prevHTMLElement;
  };

  return {
    state,
    timers,
    listeners,
    makeEl,
    makeContainer,
    reactShim,
    renderWithHook,
    flushTimers,
    dispatchKey,
    getLifecycleStats: () => ({ runs: effectRunCount, cleanups: effectCleanupCount }),
    dispose,
  };
}

async function loadRealUseDrawerA11y() {
  const hookPath = path.resolve('src/hooks/useDrawerA11y.ts');
  const bundled = await esbuild.build({
    entryPoints: [hookPath],
    bundle: true,
    format: 'cjs',
    write: false,
    platform: 'node',
    external: ['react'],
  });
  const code = bundled.outputFiles[0].text;
  return (reactShim: Record<string, unknown>) => {
    const mod = { exports: {} as { useDrawerA11y: (opts: unknown) => void } };
    const fn = new Function('require', 'module', 'exports', code);
    fn(
      (id: string) => {
        if (id === 'react') return reactShim;
        throw new Error(`Unexpected import: ${id}`);
      },
      mod,
      mod.exports
    );
    return mod.exports.useDrawerA11y as (opts: {
      isOpen: boolean;
      onClose: () => void;
      containerRef: { current: FakeElement | null };
      initialFocusRef?: { current: FakeElement | null };
    }) => void;
  };
}

async function runTests() {
  const instantiateHook = await loadRealUseDrawerA11y();
  let passed = 0;

  const test = (name: string, fn: () => void) => {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  };

  // Test 1: Opening focuses initialFocusRef, locks body scroll, and remembers trigger element
  test('Initial focus, body scroll lock, and focus retention across re-renders with fresh onClose', () => {
    const h = createTestHarness();
    try {
      const useDrawerA11y = instantiateHook(h.reactShim);
      const triggerBtn = h.makeEl('BUTTON', 'add-product-btn');
      const closeBtn = h.makeEl('BUTTON', 'close-btn');
      const nameInput = h.makeEl('INPUT', 'pf-name-fa');
      const priceInput = h.makeEl('INPUT', 'pf-price-toman');
      const saveBtn = h.makeEl('BUTTON', 'save-btn');
      const container = h.makeContainer('product-modal', [closeBtn, nameInput, priceInput, saveBtn]);

      const containerRef = { current: container as FakeElement | null };
      const initialFocusRef = { current: closeBtn as FakeElement | null };

      h.state.activeElement = triggerBtn;
      const closeCalls: number[] = [];

      // Open modal
      h.renderWithHook(useDrawerA11y, {
        isOpen: true,
        onClose: () => closeCalls.push(1),
        containerRef,
        initialFocusRef,
      });
      assert.equal(h.state.overflow, 'hidden', 'body scroll must be locked when open');
      h.flushTimers();
      assert.equal(h.state.activeElement, closeBtn, 'initial focus must land on closeBtnRef');

      const statsAfterOpen = h.getLifecycleStats();
      assert.equal(statsAfterOpen.runs, 1);
      assert.equal(statsAfterOpen.cleanups, 0);

      // Simulate user focusing text & numeric inputs and typing 20 keystrokes with new onClose references
      nameInput.focus();
      const closeFocusBeforeTyping = closeBtn.focusCalls;
      for (let i = 0; i < 10; i += 1) {
        h.renderWithHook(useDrawerA11y, {
          isOpen: true,
          onClose: () => closeCalls.push(100 + i),
          containerRef,
          initialFocusRef,
        });
        h.flushTimers();
        assert.equal(h.state.activeElement, nameInput, `focus jumped from nameInput on keystroke ${i + 1}`);
      }

      priceInput.focus();
      for (let i = 0; i < 10; i += 1) {
        h.renderWithHook(useDrawerA11y, {
          isOpen: true,
          onClose: () => closeCalls.push(200 + i),
          containerRef,
          initialFocusRef,
        });
        h.flushTimers();
        assert.equal(h.state.activeElement, priceInput, `focus jumped from priceInput on keystroke ${i + 1}`);
      }

      assert.equal(closeBtn.focusCalls, closeFocusBeforeTyping, 'closeBtnRef must never steal focus while typing');
      assert.equal(h.getLifecycleStats().runs, 1, 'drawer lifecycle effect must not re-run on onClose change');
      assert.equal(h.getLifecycleStats().cleanups, 0, 'drawer lifecycle cleanup must not run while still open');

      // Latest onClose must fire on Escape (not stale initial closure)
      const prevented = h.dispatchKey('Escape');
      assert.equal(prevented, true);
      assert.deepEqual(closeCalls, [209], 'Escape must call latest onClose reference');

      // Close modal -> restores scroll and focus back to original trigger button
      h.renderWithHook(useDrawerA11y, {
        isOpen: false,
        onClose: () => closeCalls.push(999),
        containerRef,
        initialFocusRef,
      });
      assert.equal(h.state.overflow, 'auto', 'body scroll must be restored on close');
      assert.equal(h.state.activeElement, triggerBtn, 'focus must restore to original trigger element');
      assert.equal(h.listeners.get('keydown')?.size ?? 0, 0, 'keydown listener must be removed on close');
    } finally {
      h.dispose();
    }
  });

  // Test 2: Tab & Shift+Tab focus trap and fallback initial focus when initialFocusRef is omitted
  test('Tab / Shift+Tab focus trap wraps inside container and falls back to first focusable', () => {
    const h = createTestHarness();
    try {
      const useDrawerA11y = instantiateHook(h.reactShim);
      const triggerBtn = h.makeEl('BUTTON', 'open-order-btn');
      const closeBtn = h.makeEl('BUTTON', 'od-close-btn');
      const notesTextarea = h.makeEl('TEXTAREA', 'od-admin-notes');
      const saveNotesBtn = h.makeEl('BUTTON', 'od-save-notes');
      const container = h.makeContainer('order-drawer', [closeBtn, notesTextarea, saveNotesBtn]);

      const containerRef = { current: container as FakeElement | null };
      h.state.activeElement = triggerBtn;

      h.renderWithHook(useDrawerA11y, {
        isOpen: true,
        onClose: () => {},
        containerRef,
      });
      h.flushTimers();
      assert.equal(h.state.activeElement, closeBtn, 'should focus first focusable when initialFocusRef is omitted');

      // Shift+Tab from first wraps to last
      assert.equal(h.dispatchKey('Tab', true), true);
      assert.equal(h.state.activeElement, saveNotesBtn);

      // Tab from last wraps to first
      assert.equal(h.dispatchKey('Tab', false), true);
      assert.equal(h.state.activeElement, closeBtn);

      // Focus inside textarea and type with changing onClose (simulating long admin notes)
      notesTextarea.focus();
      for (let i = 0; i < 15; i += 1) {
        h.renderWithHook(useDrawerA11y, {
          isOpen: true,
          onClose: () => {},
          containerRef,
        });
        h.flushTimers();
        assert.equal(h.state.activeElement, notesTextarea, 'long typing in admin notes must retain focus');
      }

      // Focus outside container -> Tab pulls focus back to first element
      triggerBtn.focus();
      assert.equal(h.dispatchKey('Tab', false), true);
      assert.equal(h.state.activeElement, closeBtn);
    } finally {
      h.dispose();
    }
  });

  // Test 3: Changing containerRef / initialFocusRef identities while open must not re-run lifecycle
  test('Changing ref wrapper objects while open never resets or steals focus', () => {
    const h = createTestHarness();
    try {
      const useDrawerA11y = instantiateHook(h.reactShim);
      const triggerBtn = h.makeEl('BUTTON', 'add-carpet-trigger');
      const closeBtn = h.makeEl('BUTTON', 'pf-close');
      const skuInput = h.makeEl('INPUT', 'pf-sku');
      const container = h.makeContainer('pf-dialog', [closeBtn, skuInput]);

      h.state.activeElement = triggerBtn;
      h.renderWithHook(useDrawerA11y, {
        isOpen: true,
        onClose: () => {},
        containerRef: { current: container },
        initialFocusRef: { current: closeBtn },
      });
      h.flushTimers();
      assert.equal(h.state.activeElement, closeBtn);

      skuInput.focus();
      const closeFocusBefore = closeBtn.focusCalls;
      for (let i = 0; i < 8; i += 1) {
        h.renderWithHook(useDrawerA11y, {
          isOpen: true,
          onClose: () => {},
          containerRef: { current: container },
          initialFocusRef: { current: closeBtn },
        });
        h.flushTimers();
        assert.equal(h.state.activeElement, skuInput);
      }

      assert.equal(closeBtn.focusCalls, closeFocusBefore);
      assert.equal(h.getLifecycleStats().runs, 1);
      assert.equal(h.getLifecycleStats().cleanups, 0);
    } finally {
      h.dispose();
    }
  });

  // Test 4: Clicking directly into an input before the 20ms timer expires keeps focus inside the input
  test('Guarded 20ms initial focus timer does not steal focus from an already-focused input', () => {
    const h = createTestHarness();
    try {
      const useDrawerA11y = instantiateHook(h.reactShim);
      const triggerBtn = h.makeEl('BUTTON', 'add-carpet-trigger');
      const closeBtn = h.makeEl('BUTTON', 'pf-close');
      const nameInput = h.makeEl('INPUT', 'pf-name-fa');
      const container = h.makeContainer('pf-dialog', [closeBtn, nameInput]);

      h.state.activeElement = triggerBtn;
      h.renderWithHook(useDrawerA11y, {
        isOpen: true,
        onClose: () => {},
        containerRef: { current: container },
        initialFocusRef: { current: closeBtn },
      });

      // User clicks into input before 20ms timer fires
      nameInput.focus();
      h.flushTimers();
      assert.equal(h.state.activeElement, nameInput, 'timer must not pull focus back to closeBtn');
      assert.equal(closeBtn.focusCalls, 0);
    } finally {
      h.dispose();
    }
  });

  // Test 5: Source regression checks for useDrawerA11y, ProductFormModal, OrderDetailDrawer & AdminProductsTab
  test('Static regression checks on useDrawerA11y, ProductFormModal, OrderDetailDrawer, and AdminProductsTab', () => {
    const hookSrc = fs.readFileSync('src/hooks/useDrawerA11y.ts', 'utf8');
    const productModalSrc = fs.readFileSync('src/components/admin/ProductFormModal.tsx', 'utf8');
    const orderDrawerSrc = fs.readFileSync('src/components/admin/OrderDetailDrawer.tsx', 'utf8');
    const productsTabSrc = fs.readFileSync('src/components/admin/AdminProductsTab.tsx', 'utf8');

    assert.match(hookSrc, /const onCloseRef = useRef\(onClose\);/);
    assert.match(hookSrc, /const containerRefRef = useRef\(containerRef\);/);
    assert.match(hookSrc, /const initialFocusRefRef = useRef\(initialFocusRef\);/);
    assert.match(hookSrc, /onCloseRef\.current\(\);/);
    assert.match(hookSrc, /\},\s*\[isOpen\]\);/, 'lifecycle useEffect must depend strictly on [isOpen]');
    assert.match(hookSrc, /container\.contains\(active\)/, 'initial focus timer must guard active element inside container');

    assert.match(
      productModalSrc,
      /const handleCancelOrClose = useCallback\(\(\) => \{/,
      'ProductFormModal handleCancelOrClose must be memoized with useCallback'
    );
    assert.match(
      orderDrawerSrc,
      /const handleClose = useCallback\(\(\) => \{/,
      'OrderDetailDrawer handleClose must be memoized with useCallback'
    );
    assert.match(
      productsTabSrc,
      /const handleCloseForm = useCallback\(\(\) => \{/,
      'AdminProductsTab handleCloseForm must be memoized with useCallback'
    );
  });

  // Test 6: Disconnected initialTarget must not receive focus when 20ms timer fires
  test('Delayed initial focus skips disconnected targets and containers', () => {
    const h = createTestHarness();
    try {
      const useDrawerA11y = instantiateHook(h.reactShim);
      const triggerBtn = h.makeEl('BUTTON', 'trigger');
      const closeBtn = h.makeEl('BUTTON', 'close');
      const container = h.makeContainer('dialog', [closeBtn]);
      h.state.activeElement = triggerBtn;

      h.renderWithHook(useDrawerA11y, {
        isOpen: true,
        onClose: () => {},
        containerRef: { current: container },
        initialFocusRef: { current: closeBtn },
      });

      closeBtn.isConnected = false;
      container.isConnected = false;
      h.flushTimers();

      assert.equal(closeBtn.focusCalls, 0, 'disconnected closeBtn must never be focused');
      assert.equal(h.state.activeElement, triggerBtn, 'active element should remain unchanged');
    } finally {
      h.dispose();
    }
  });

  // Test 7: Full Admin Panel coverage across all 6 sections (carpets, categories, orders, customers, settings, dialogs)
  test('Full Admin Panel focus & a11y regression checks across all 6 sections', () => {
    const hookSrc = fs.readFileSync('src/hooks/useDrawerA11y.ts', 'utf8');
    assert.match(hookSrc, /initialTarget\.isConnected/, 'initial focus timer must guard initialTarget.isConnected');
    assert.match(hookSrc, /container\.isConnected/, 'initial focus timer must guard container.isConnected');

    const adminDir = 'src/components/admin';
    const adminFiles = fs.readdirSync(adminDir).filter((f) => f.endsWith('.tsx')).sort();

    // 7a. All Admin drawers/modals use useDrawerA11y and memoized onClose handlers
    const categoriesSrc = fs.readFileSync(`${adminDir}/AdminCategoriesTab.tsx`, 'utf8');
    assert.match(categoriesSrc, /useDrawerA11y\(/, 'AdminCategoriesTab must use useDrawerA11y');
    assert.match(categoriesSrc, /const handleCloseForm = useCallback\(/, 'AdminCategoriesTab form close handler must use useCallback');
    assert.match(categoriesSrc, /const handleCloseDelete = useCallback\(/, 'AdminCategoriesTab delete close handler must use useCallback');
    assert.match(categoriesSrc, /isOpen:\s*formOpen/, 'AdminCategoriesTab Add/Edit modal must wire useDrawerA11y');
    assert.match(categoriesSrc, /isOpen:\s*Boolean\(deleteTarget\)/, 'AdminCategoriesTab Delete modal must wire useDrawerA11y');

    const productsTabSrc = fs.readFileSync(`${adminDir}/AdminProductsTab.tsx`, 'utf8');
    assert.match(productsTabSrc, /const handleCloseDetail = useCallback\(/, 'AdminProductsTab detail close handler must use useCallback');
    assert.match(productsTabSrc, /const handleCloseDelete = useCallback\(/, 'AdminProductsTab delete close handler must use useCallback');
    assert.match(productsTabSrc, /isOpen:\s*Boolean\(detailProduct\)/, 'AdminProductsTab Quick Detail modal must wire useDrawerA11y');
    assert.match(productsTabSrc, /isOpen:\s*Boolean\(deleteTarget\)/, 'AdminProductsTab Delete modal must wire useDrawerA11y');

    const secondarySrc = fs.readFileSync(`${adminDir}/AdminSecondaryTab.tsx`, 'utf8');
    assert.match(secondarySrc, /const handleCloseOrderDrawer = useCallback\(/, 'AdminSecondaryTab order drawer close handler must use useCallback');
    assert.match(secondarySrc, /const handleCloseCustomerDrawer = useCallback\(/, 'AdminSecondaryTab customer drawer close handler must use useCallback');
    assert.match(secondarySrc, /const handleCloseConfirmDialog = useCallback\(/, 'AdminSecondaryTab confirm dialog close handler must use useCallback');
    assert.match(secondarySrc, /isOpen:\s*Boolean\(confirmTarget\)/, 'AdminSecondaryTab status alertdialog must wire useDrawerA11y');
    assert.doesNotMatch(secondarySrc, /onClose=\{\(\) => setSelectedOrderId/, 'AdminSecondaryTab must not pass inline arrow onClose to OrderDetailDrawer');
    assert.doesNotMatch(secondarySrc, /onClose=\{\(\) => setSelectedCustomerKey/, 'AdminSecondaryTab must not pass inline arrow onClose to CustomerDetailDrawer');

    const customerDrawerSrc = fs.readFileSync(`${adminDir}/CustomerDetailDrawer.tsx`, 'utf8');
    assert.match(customerDrawerSrc, /useDrawerA11y\(/, 'CustomerDetailDrawer must use useDrawerA11y');

    const dashboardSrc = fs.readFileSync(`${adminDir}/AdminDashboard.tsx`, 'utf8');
    assert.match(dashboardSrc, /const closeDrawer = useCallback\(/, 'AdminDashboard closeDrawer must use useCallback');
    assert.match(dashboardSrc, /const closeLightbox = useCallback\(/, 'AdminDashboard closeLightbox must use useCallback');
    assert.match(dashboardSrc, /isOpen:\s*Boolean\(lightbox\)/, 'AdminDashboard lightbox must wire useDrawerA11y');
    assert.doesNotMatch(dashboardSrc, /window\.addEventListener\('keydown'/, 'AdminDashboard must rely on useDrawerA11y rather than duplicate window keydown listeners');

    // 7b. Store settings & homepage content inline forms must stay free of focus-stealing logic
    for (const file of ['AdminContactSettingsTab.tsx', 'AdminHomepageContentTab.tsx']) {
      const src = fs.readFileSync(`${adminDir}/${file}`, 'utf8');
      assert.doesNotMatch(src, /\.focus\(/, `${file} must not call .focus()`);
      assert.doesNotMatch(src, /autoFocus/, `${file} must not use autoFocus`);
      assert.doesNotMatch(src, /onBlur=/, `${file} must not attach onBlur focus handlers`);
    }

    // 7c. Global invariants across ALL files in src/components/admin/
    const seenIds = new Map<string, string>();
    for (const file of adminFiles) {
      const src = fs.readFileSync(`${adminDir}/${file}`, 'utf8');
      assert.doesNotMatch(src, /\.focus\(/, `${file} must not call .focus() directly outside useDrawerA11y`);
      assert.doesNotMatch(src, /autoFocus/, `${file} must not use autoFocus`);
      assert.doesNotMatch(src, /onBlur=/, `${file} must not use onBlur`);

      // Check every <button> has an explicit type attribute
      const buttonRegex = /<button\b([^>]*)>/g;
      let bm: RegExpExecArray | null;
      while ((bm = buttonRegex.exec(src)) !== null) {
        assert.match(bm[1], /\btype="/, `${file} contains a <button> without an explicit type attribute`);
      }

      // Check no duplicate static id="..." across admin components and all htmlFor match an id in the same file
      const fileIds = new Set<string>();
      const idRegex = /\bid="([^"]+)"/g;
      let im: RegExpExecArray | null;
      while ((im = idRegex.exec(src)) !== null) {
        const id = im[1];
        assert.ok(!seenIds.has(id), `Duplicate static id="${id}" in ${file} and ${seenIds.get(id)}`);
        seenIds.set(id, file);
        fileIds.add(id);
      }
      const forRegex = /\bhtmlFor="([^"]+)"/g;
      let fm: RegExpExecArray | null;
      while ((fm = forRegex.exec(src)) !== null) {
        assert.ok(fileIds.has(fm[1]), `${file} has htmlFor="${fm[1]}" with no matching id in the file`);
      }
    }
  });

  // Test 8: Container initial focus (no close-button focus ring on open) & Shift+Tab wrapping
  test('Initial focus targets drawer container with preventScroll and Shift+Tab wraps cleanly', () => {
    const hookSrc = fs.readFileSync('src/hooks/useDrawerA11y.ts', 'utf8');
    assert.match(hookSrc, /initialTarget\.focus\(\{\s*preventScroll:\s*true\s*\}\);/, 'initial focus must pass { preventScroll: true }');
    assert.match(hookSrc, /active === container/, 'Shift+Tab trap must wrap when container itself holds focus');

    const h = createTestHarness();
    try {
      const useDrawerA11y = instantiateHook(h.reactShim);
      const triggerBtn = h.makeEl('BUTTON', 'trigger');
      const closeBtn = h.makeEl('BUTTON', 'close');
      const nameInput = h.makeEl('INPUT', 'name');
      const saveBtn = h.makeEl('BUTTON', 'save');
      const container = h.makeContainer('dialog', [closeBtn, nameInput, saveBtn]);
      h.state.activeElement = triggerBtn;

      h.renderWithHook(useDrawerA11y, {
        isOpen: true,
        onClose: () => {},
        containerRef: { current: container },
        initialFocusRef: { current: container },
      });

      h.flushTimers();
      assert.equal(h.state.activeElement, container, 'drawer container must receive initial focus');
      assert.equal(closeBtn.focusCalls, 0, 'close button must not receive initial focus');

      // Shift+Tab from the focused container wraps to the last focusable control
      const prevented = h.dispatchKey('Tab', true);
      assert.equal(prevented, true, 'Shift+Tab from container must be trapped');
      assert.equal(h.state.activeElement, saveBtn, 'Shift+Tab from container must wrap to last focusable element');
    } finally {
      h.dispose();
    }

    const drawerChecks: Array<[string, RegExp]> = [
      ['src/components/admin/ProductFormModal.tsx', /initialFocusRef:\s*modalRef/],
      ['src/components/admin/AdminCategoriesTab.tsx', /initialFocusRef:\s*formDialogRef/],
      ['src/components/admin/OrderDetailDrawer.tsx', /initialFocusRef:\s*drawerRef/],
      ['src/components/admin/CustomerDetailDrawer.tsx', /initialFocusRef:\s*drawerRef/],
      ['src/components/admin/AdminProductsTab.tsx', /initialFocusRef:\s*detailDialogRef/],
      ['src/components/admin/AdminDashboard.tsx', /initialFocusRef:\s*drawerRef/],
    ];
    for (const [file, pattern] of drawerChecks) {
      const src = fs.readFileSync(file, 'utf8');
      assert.match(src, pattern, `${file} must pass its container ref as initialFocusRef`);
      assert.match(src, /tabIndex=\{-1\}/, `${file} must set tabIndex={-1} on the focusable dialog container`);
    }
  });

  console.log(`\nALL_FOCUS_TESTS_PASSED (${passed}/8)`);
}

runTests().catch((err) => {
  console.error('FOCUS_TEST_FAILED:', err);
  process.exit(1);
});
