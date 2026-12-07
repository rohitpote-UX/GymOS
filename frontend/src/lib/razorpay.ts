import { confirmSheet } from '../components/feedback/feedbackStore';
export interface RazorpayCheckoutOptions {
  key: string;
  amount_paise: number;
  order_id: string;
  name: string;
  description?: string;
  prefill?: {
    name?: string;
    contact?: string;
    email?: string;
  };
  fake?: boolean;
  confirmText?: string;
  themeColor?: string;
}

export interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on?: (event: string, cb: (payload: { error?: { description?: string; reason?: string } }) => void) => void;
}

type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayInstance;

const CHECKOUT_SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';
const LOAD_TIMEOUT_MS = 15000;

let checkoutLoadPromise: Promise<void> | null = null;

function getRazorpayConstructor(): RazorpayConstructor | undefined {
  return (window as unknown as { Razorpay?: RazorpayConstructor }).Razorpay;
}

/**
 * Load Razorpay's checkout.js once with a 15-second timeout.
 */
export function loadCheckout(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Razorpay checkout requires a browser environment'));
  }

  if (getRazorpayConstructor()) {
    return Promise.resolve();
  }

  if (checkoutLoadPromise) {
    return checkoutLoadPromise;
  }

  checkoutLoadPromise = new Promise<void>((resolve, reject) => {
    let finished = false;
    const timer = window.setTimeout(() => {
      if (finished) return;
      finished = true;
      checkoutLoadPromise = null;
      reject(new Error('Razorpay checkout timed out while loading'));
    }, LOAD_TIMEOUT_MS);

    const cleanup = () => {
      window.clearTimeout(timer);
    };

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${CHECKOUT_SCRIPT_URL}"]`
    );
    const script = existing ?? document.createElement('script');

    const handleLoad = () => {
      if (finished) return;
      finished = true;
      cleanup();
      if (getRazorpayConstructor()) {
        resolve();
      } else {
        checkoutLoadPromise = null;
        reject(new Error('Razorpay checkout failed to initialize'));
      }
    };

    const handleError = () => {
      if (finished) return;
      finished = true;
      cleanup();
      checkoutLoadPromise = null;
      reject(new Error('Could not load Razorpay checkout.js'));
    };

    script.addEventListener('load', handleLoad, { once: true });
    script.addEventListener('error', handleError, { once: true });

    if (!existing) {
      script.src = CHECKOUT_SCRIPT_URL;
      script.async = true;
      (document.head ?? document.body).appendChild(script);
    }
  });

  return checkoutLoadPromise;
}

/**
 * Open Razorpay Checkout (or explicit Test Payment confirm in local fake mode).
 * Resolves to the signed payment response, `null` when dismissed, or rejects on failure.
 */
export async function openCheckout(
  opts: RazorpayCheckoutOptions
): Promise<RazorpaySuccessResponse | null> {
  if (opts.fake) {
    const rupeeAmount = (opts.amount_paise / 100).toFixed(2);
    const promptText =
      opts.confirmText ||
      `Test payment: Confirm ₹${rupeeAmount} for ${opts.name}?`;
    if (!(await confirmSheet({ title: promptText }))) {
      return null;
    }
    return {
      razorpay_payment_id: `pay_test_${Date.now().toString(36)}`,
      razorpay_order_id: opts.order_id,
      razorpay_signature: 'fake_ok',
    };
  }

  await loadCheckout();
  const Razorpay = getRazorpayConstructor();
  if (!Razorpay) {
    throw new Error('Razorpay checkout unavailable');
  }

  return new Promise<RazorpaySuccessResponse | null>((resolve, reject) => {
    let settled = false;

    const instance = new Razorpay({
      key: opts.key,
      amount: opts.amount_paise,
      currency: 'INR',
      name: opts.name,
      description: opts.description ?? '',
      order_id: opts.order_id,
      prefill: opts.prefill ?? {},
      theme: { color: opts.themeColor ?? '#D92332' },
      handler: (resp: {
        razorpay_payment_id: string;
        razorpay_order_id?: string;
        razorpay_signature: string;
      }) => {
        if (settled) return;
        settled = true;
        resolve({
          razorpay_payment_id: resp.razorpay_payment_id,
          razorpay_order_id: resp.razorpay_order_id || opts.order_id,
          razorpay_signature: resp.razorpay_signature,
        });
      },
      modal: {
        ondismiss: () => {
          if (settled) return;
          settled = true;
          resolve(null);
        },
      },
    });

    instance.on?.('payment.failed', (resp) => {
      if (settled) return;
      settled = true;
      reject(
        new Error(
          resp?.error?.description || resp?.error?.reason || 'Payment failed'
        )
      );
    });

    instance.open();
  });
}
