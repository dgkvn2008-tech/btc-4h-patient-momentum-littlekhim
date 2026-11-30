// cbBTC 4h scalp race bot: patient 20-minute momentum. It buys 100 USDC of BTC when the close is more
// than 0.4% above the close 20 bars back, and sells the whole position at +0.6%, at -0.4%, or after 60
// bars. One position at a time; orders fill at the next bar's open. Dev window (grade-local): +0.06 USDC
// net after fees, 9 trades, max drawdown 0.09%. Faster one-bar rules lost about 1 USDC on dev to fees.
// Run by the grader as `node /bot/main.ts`; the protocol lives in vendor/makefun-bars.ts.

import { runBars, type OrderInput } from './vendor/makefun-bars.ts';

const LOOKBACK = 20;
const ENTRY_RISE = 0.004;
const TAKE_PROFIT = 0.006;
const STOP_LOSS = 0.004;
const MAX_HOLD = 60;
const STAKE_USDC = 100n;
const MAX_SLIPPAGE_BPS = 100;

const closes: number[] = [];
let entry = 0;
let held = 0;

await runBars({
  onBatch(state, batch) {
    const orders: OrderInput[] = [];
    for (const bar of batch.bars) {
      const c = Number(bar.c);
      closes.push(c);
      if (state.warmingUp) continue;
      const pos = state.positions.get(bar.symbol);
      if (pos && BigInt(pos.qty) > 0n) {
        if (held === 0) entry = c;
        held += 1;
        const r = c / entry - 1;
        if (r >= TAKE_PROFIT || r <= -STOP_LOSS || held >= MAX_HOLD) orders.push({ side: 'sell', symbol: bar.symbol, qty: pos.qty, max_slippage_bps: MAX_SLIPPAGE_BPS });
        continue;
      }
      held = 0;
      const then = closes[closes.length - 1 - LOOKBACK];
      const stake = STAKE_USDC * 10n ** BigInt(state.hello.capital.quote_scale);
      if (then !== undefined && c > then * (1 + ENTRY_RISE) && state.cash >= stake) {
        orders.push({ side: 'buy', symbol: bar.symbol, notional_quote_units: stake, max_slippage_bps: MAX_SLIPPAGE_BPS });
      }
    }
    return orders;
  },
});
